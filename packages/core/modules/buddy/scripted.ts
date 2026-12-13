/**
 * Keyword answers used when AI is off, over its daily cap, or failing. Built from the same FACTS
 * as the AI prompt, so the two never disagree. Pure: easy to test.
 */
import type { EventKind } from "@gdg/core/db/schema";
import { BUDDY_NAME, INSTAGRAM_URL, eventLine, type BuddyFacts } from "./facts";

const KIND_WORDS: [RegExp, EventKind, string][] = [
  [/devfest/, "devfest", "DevFest"],
  [/hack/, "hackathon", "hackathons"],
  [/workshop|hands[- ]on/, "workshop", "workshops"],
  [/study ?jam|cohort/, "study_jam", "study jams"],
  [/\btalks?\b|speaker/, "talk", "talks"],
  [/meet ?up/, "meetup", "meetups"],
  [/social|party|hangout/, "social", "socials"],
];

const SUGGEST = "Try asking: *What's next?*, *How do I register?* or *Who runs GDG GEU?*";

export function scriptedReply(question: string, f: BuddyFacts): string {
  const q = question.toLowerCase().replace(/\s+/g, " ").trim();
  const list = (events: BuddyFacts["upcoming"]) => events.map((e) => `- ${eventLine(e)}`).join("\n");

  if (/^(hi+|hey+|hello+|yo|namaste|hola|sup|good (morning|afternoon|evening))\b/.test(q)) {
    return `Hey there! 👋 I'm **${BUDDY_NAME}**, the GDG GEU buddy. I can tell you what's coming up, how to register, where your ticket lives and who runs the chapter.\n\n${SUGGEST}`;
  }

  if (/code of conduct|\bcoc\b|rules|harass|safe/.test(q)) {
    return "Everyone at our events, online and offline, follows our [Code of Conduct](/code-of-conduct): be kind, be inclusive, no harassment. If something feels off, tell any organizer.";
  }

  if (/volunteer|core team|join (the )?team|help (out|run)|recruit|be part/.test(q)) {
    return `Love that! 💙 To volunteer or join the core team, DM us on [Instagram](${INSTAGRAM_URL}) and tell us what you'd like to work on. Showing up at a few [events](/events) is the best start.`;
  }

  if (/team|organi[sz]er|lead|who (runs|is behind|started)|founder/.test(q)) {
    if (!f.organizers.length) return "The team for this term will be announced soon. Watch our [Instagram](" + INSTAGRAM_URL + ")!";
    return `GDG GEU is run by its organizers:\n${f.organizers.map((o) => `- **${o.name}**, ${o.title}`).join("\n")}\n\nMeet them on the [Team page](/team).`;
  }

  if (/certificate|\bcert\b|verify/.test(q)) {
    return "Certificates go to everyone who was **checked in** at an event. After the event, find yours in [GDG Pass](/app/certificates). Each has a code anyone can check at [/verify](/verify). 📜";
  }

  if (/badge|streak|\bxp\b|level|points/.test(q)) {
    return "Every check-in earns XP, badges and keeps your monthly streak alive. See your progress in [GDG Pass](/app/badges). Registering alone doesn't count: showing up does! 🔥";
  }

  if (/ticket|qr|scan|entry|door|check ?in/.test(q)) {
    return "Your ticket is a QR code in [GDG Pass](/app/tickets). Show it at the door and a volunteer scans it. That's it! 🎟️";
  }

  if (/cancel|can't (come|make it)|cannot attend/.test(q)) {
    return "No worries. Open your [dashboard](/app) and cancel your registration. Your seat goes to the next person on the waitlist.";
  }

  if (/wait ?list|full|no seats/.test(q)) {
    return "If an event is full and has a waitlist, press Register and you join the waitlist. When someone cancels, you move up automatically and your ticket shows in your [dashboard](/app).";
  }

  if (/register|sign ?up|rsvp|book|enrol|enroll|how (do|can) i (join|attend)|seat/.test(q)) {
    const open = f.upcoming.filter((e) => e.state === "open");
    const now = open.length ? `\n\nOpen right now:\n${list(open.slice(0, 3))}` : "";
    return `Easy: sign in with Google, open an event and press **Register**. If it's full you can join the waitlist, and your QR ticket appears in your [dashboard](/app).${now}`;
  }

  for (const [re, kind, label] of KIND_WORDS) {
    if (re.test(q)) {
      const hits = f.upcoming.filter((e) => e.kind === kind);
      if (hits.length) return `Upcoming ${label}:\n${list(hits)}`;
      const past = f.past.filter((e) => e.kind === kind);
      const pastText = past.length ? ` Last time: ${past.map((e) => `[${e.title}](/events/${e.slug})`).join(", ")}.` : "";
      return `No ${label} on the calendar right now.${pastText} Follow us on [Instagram](${INSTAGRAM_URL}) to hear first.`;
    }
  }

  if (/online|remote|virtual/.test(q)) {
    const online = f.upcoming.filter((e) => e.where === "Online");
    return online.length ? `Online events coming up:\n${list(online)}` : "No online events scheduled right now. See everything on the [events page](/events).";
  }

  if (/past|previous|last (event|time)|happened|recap/.test(q)) {
    return f.past.length
      ? `Recent events:\n${f.past.slice(0, 4).map((e) => `- [${e.title}](/events/${e.slug}) · ${e.when}`).join("\n")}`
      : "No past events yet. We're just getting started! 🚀";
  }

  if (/next|upcoming|event|happening|schedule|calendar|when|this (week|month)|soon/.test(q)) {
    if (!f.upcoming.length) return `Nothing scheduled yet. Follow us on [Instagram](${INSTAGRAM_URL}) and you'll hear first!`;
    const [first, ...rest] = f.upcoming;
    const more = rest.length ? `\n\nAlso coming up:\n${list(rest.slice(0, 2))}` : "";
    return `Next up: ${eventLine(first)}${more}\n\nAll events: [/events](/events)`;
  }

  if (/contact|instagram|insta|reach|email|\bdm\b|social media/.test(q)) {
    return `The fastest way to reach us is a DM on [Instagram](${INSTAGRAM_URL}).`;
  }

  if (/\bgdg\b|google developer|what (is|'s) this|about (you|this|the chapter|the club)/.test(q)) {
    return "GDG on Campus Graphic Era University is a student-run Google Developer Group. We run workshops, talks, study jams, hackathons and DevFest, open to every student, whatever you study. More on the [About page](/about).";
  }

  if (/thank|thanks|thx|\bty\b|awesome|cool|great/.test(q)) {
    return "Anytime! 😄 Anything else you'd like to know?";
  }

  return `Hmm, I'm not sure about that one. I know about our events, registering, tickets and the team. For anything else, DM us on [Instagram](${INSTAGRAM_URL}).\n\n${SUGGEST}`;
}
