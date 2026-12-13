import { z } from "zod";
import { aiEnabled, allowVisitor, getBuddyFacts, recordTokens, reserveDailySlot, scriptedReply, streamReply, systemPrompt } from "@gdg/core/modules/buddy";

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(600) }))
    .min(1)
    .max(20)
    .refine((m) => m.at(-1)?.role === "user", "The last message must be the user's."),
});

const encoder = new TextEncoder();

function textResponse(body: ReadableStream<Uint8Array> | string, mode: "ai" | "scripted", status = 200) {
  return new Response(body, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-buddy-mode": mode },
  });
}

/** Chat with the buddy bot. Streams plain text; falls back to scripted answers whenever AI is unavailable. */
export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return textResponse("I couldn't read that message. Try again?", "scripted", 400);

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowVisitor(visitor)) {
    return textResponse("Whoa, that's a lot of questions! 😅 Give me a minute to catch my breath.", "scripted", 429);
  }

  const turns = parsed.data.messages.slice(-8);
  const question = turns.at(-1)!.content;
  const facts = await getBuddyFacts();

  if (!aiEnabled() || !(await reserveDailySlot())) {
    return textResponse(scriptedReply(question, facts), "scripted");
  }

  const system = systemPrompt(facts);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let sent = false;
      try {
        for await (const chunk of streamReply(system, turns, request.signal, (i, o) => void recordTokens(i, o).catch(() => {}))) {
          sent = true;
          controller.enqueue(encoder.encode(chunk));
        }
      } catch (err) {
        if (request.signal.aborted) return controller.close();
        console.error("[buddy] bedrock error", err instanceof Error ? err.name : err);
        // Nothing streamed yet: answer from the script instead. Mid-answer: say so honestly.
        controller.enqueue(encoder.encode(sent ? "\n\n_(I lost my train of thought. Ask me again?)_" : scriptedReply(question, facts)));
      }
      controller.close();
    },
  });
  return textResponse(stream, "ai");
}
