import { afterEach, describe, expect, it, vi } from "vitest";

// streamForky never touches the database; keep the import from opening a connection.
vi.mock("@gdg/core/lib/db", () => ({ db: {} }));

const { ForkyRateLimited, streamForky } = await import("@gdg/core/modules/forky/server");

function sse(chunks: string[]) {
  const enc = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(c) {
        for (const ch of chunks) c.enqueue(enc.encode(ch));
        c.close();
      },
    }),
    { status: 200, headers: { "content-type": "text/event-stream" } },
  );
}

async function collect(gen: AsyncGenerator<string>) {
  let out = "";
  for await (const t of gen) out += t;
  return out;
}

afterEach(() => vi.unstubAllGlobals());

describe("streamForky (Gemini SSE)", () => {
  it("joins text across events split mid-line and reports the last usage", async () => {
    const a = JSON.stringify({ candidates: [{ content: { parts: [{ text: "Hello " }] } }] });
    const b = JSON.stringify({ candidates: [{ content: { parts: [{ text: "there!" }] } }], usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 7 } });
    const body = `data: ${a}\r\n\r\ndata: ${b}\r\n\r\n`;
    const fetchMock = vi.fn(async () => sse([body.slice(0, 20), body.slice(20, 61), body.slice(61)]));
    vi.stubGlobal("fetch", fetchMock);
    const onUsage = vi.fn();

    const text = await collect(streamForky("sys", [{ role: "user", content: "hi" }], new AbortController().signal, onUsage));

    expect(text).toBe("Hello there!");
    expect(onUsage).toHaveBeenCalledWith(120, 7);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain(":streamGenerateContent?alt=sse");
    const sent = JSON.parse(String(init.body));
    expect(sent.systemInstruction.parts[0].text).toBe("sys");
    expect(sent.contents).toEqual([{ role: "user", parts: [{ text: "hi" }] }]);
  });

  it("turns a 429 into ForkyRateLimited and other errors into a plain error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("slow down", { status: 429 })));
    await expect(collect(streamForky("s", [{ role: "user", content: "q" }], new AbortController().signal, () => {}))).rejects.toBeInstanceOf(ForkyRateLimited);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("bad key", { status: 400 })));
    await expect(collect(streamForky("s", [{ role: "user", content: "q" }], new AbortController().signal, () => {}))).rejects.toThrow("Gemini HTTP 400");
  });
});
