export type ForkyTurn = { role: "user" | "assistant"; content: string };

/** Gemini wants turns that start with the user and alternate user / model. */
export function toGeminiContents(turns: ForkyTurn[]) {
  const out: { role: "user" | "model"; parts: { text: string }[] }[] = [];
  for (const t of turns) {
    const role = t.role === "assistant" ? "model" : "user";
    if (!out.length && role !== "user") continue;
    const last = out.at(-1);
    if (last && last.role === role) last.parts.push({ text: t.content });
    else out.push({ role, parts: [{ text: t.content }] });
  }
  return out;
}
