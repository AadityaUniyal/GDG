import { z } from "zod";
import { allowVisitor } from "@gdg/core/modules/buddy";
import {
  ForkyRateLimited,
  forkyAiEnabled,
  forkyPrompt,
  forkyScripted,
  getForkyFacts,
  recordForkyLimited,
  recordForkyTokens,
  redactPersonal,
  reserveForkySlot,
  streamForky,
} from "@gdg/core/modules/forky";
import { getHub } from "@/lib/hub";

// Same trimming as Byte: only the last few turns reach the model, trimmed before the length limits apply.
const MAX_TURNS = 8;
const MAX_QUESTION = 600;
const MAX_REPLY = 2_000;

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(20_000) }))
    .min(1)
    .max(200)
    .transform((all) =>
      all
        .map((m) => ({ role: m.role, content: m.content.trim() }))
        .filter((m) => m.content.length > 0)
        .slice(-MAX_TURNS)
        // Questions lose email addresses and phone numbers before they leave the portal (free tier).
        .map((m) => ({ ...m, content: m.role === "user" ? redactPersonal(m.content.slice(0, MAX_QUESTION)) : m.content.slice(0, MAX_REPLY) })),
    )
    .refine((m) => m.at(-1)?.role === "user", "The last message must be the user's."),
});

const encoder = new TextEncoder();

function textResponse(body: ReadableStream<Uint8Array> | string, mode: "ai" | "scripted", status = 200) {
  return new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-forky-mode": mode } });
}

/**
 * Chat with Forky inside one event hub. Only people who can see the inside of the hub (participants and the event's
 * team) may ask. Streams plain text; answers from a script whenever the AI is off, capped or rate limited by Google.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/hub/[slug]/forky">) {
  const { slug } = await ctx.params;
  const hub = await getHub(slug);
  if (!hub.user || hub.realAccess.kind === "none") return textResponse("Forky only talks to people inside this event's hub.", "scripted", 403);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return textResponse("I couldn't read that message. Try again?", "scripted", 400);
  if (!allowVisitor(`forky:${hub.user.id}`)) return textResponse("That's a lot of questions! Give me a minute to catch up.", "scripted", 429);

  const turns = parsed.data.messages;
  const question = turns.at(-1)!.content;
  const facts = await getForkyFacts(hub.event);

  if (!forkyAiEnabled() || !(await reserveForkySlot())) return textResponse(forkyScripted(question, facts), "scripted");

  const system = forkyPrompt(facts);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sent = false;
      try {
        for await (const chunk of streamForky(system, turns, request.signal, (i, o) => void recordForkyTokens(i, o).catch(() => {}))) {
          sent = true;
          controller.enqueue(encoder.encode(chunk));
        }
      } catch (err) {
        if (request.signal.aborted) return controller.close();
        if (err instanceof ForkyRateLimited) void recordForkyLimited().catch(() => {});
        else console.error("[forky] gemini error", err instanceof Error ? err.message : err);
        // Nothing streamed yet: answer from the script. Mid-answer: say so honestly.
        controller.enqueue(encoder.encode(sent ? "\n\n_(I lost my train of thought. Ask me again?)_" : forkyScripted(question, facts)));
      }
      controller.close();
    },
  });
  return textResponse(stream, "ai");
}
