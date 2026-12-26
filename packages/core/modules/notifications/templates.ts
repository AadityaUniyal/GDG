/**
 * Transactional email templates. Plain, accessible HTML (one column, real text, no images
 * required) plus a text version. Times are always in the event's zone.
 */
import type { MailMessage } from "@gdg/core/lib/mail";
import { prepItems } from "@gdg/core/modules/events/admin-schema";

export type EmailContext = {
  siteUrl: string;
  user: { name: string; email: string };
  event: {
    title: string;
    slug: string;
    startsAt: Date;
    endsAt: Date;
    timezone: string;
    venue: string | null;
    isOnline: boolean;
    meetingUrl: string | null;
    /** Event-portal events: people join calls through the portal's pass check, so the email never carries the raw link. */
    hub?: boolean;
    /** "Before you come" list, one item per line. Only the reminder uses it. */
    prepMd?: string;
  };
  registrationId: string;
};

export type EmailKind = "confirmed" | "waitlisted" | "promoted" | "cancelled" | "event_cancelled" | "reminder";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function when(ctx: EmailContext) {
  const f = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: ctx.event.timezone,
  });
  const tz = ctx.event.timezone === "Asia/Kolkata" ? "IST" : ctx.event.timezone;
  return `${f.format(ctx.event.startsAt)} ${tz}`;
}

function layout(ctx: EmailContext, heading: string, paragraphs: string[], cta?: { label: string; href: string }) {
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f0f0f0;font-family:'Google Sans',Arial,sans-serif;color:#1e1e1e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:2px solid #1e1e1e;border-radius:24px" cellpadding="0" cellspacing="0">
<tr><td style="padding:28px 28px 8px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#5f5f5f">GDG on Campus · Graphic Era University</td></tr>
<tr><td style="padding:0 28px"><h1 style="font-size:24px;line-height:1.3;margin:8px 0 16px;font-weight:500">${esc(heading)}</h1>
${paragraphs.map((p) => `<p style="font-size:16px;line-height:1.5;margin:0 0 14px">${p}</p>`).join("")}
${cta ? `<p style="margin:24px 0"><a href="${esc(cta.href)}" style="display:inline-block;background:#1e1e1e;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:999px;font-weight:500">${esc(cta.label)}</a></p>` : ""}
</td></tr>
<tr><td style="padding:16px 28px 28px;font-size:13px;color:#5f5f5f;border-top:2px solid #f0f0f0">You're getting this because you registered for an event at ${esc(new URL(ctx.siteUrl).host)}. #GDGOnCampus</td></tr>
</table></td></tr></table></body></html>`;
  return html;
}

/** Strips the tags we use in paragraphs, for the text/plain part. */
const plain = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

export function renderEmail(kind: EmailKind, ctx: EmailContext): MailMessage {
  const e = ctx.event;
  const title = esc(e.title);
  const first = esc(ctx.user.name.split(" ")[0] || "there");
  const place = e.isOnline ? "Online" : esc(e.venue ?? "Graphic Era University");
  const eventUrl = `${ctx.siteUrl}/events/${e.slug}`;
  const ticketUrl = `${ctx.siteUrl}/app/tickets/${ctx.registrationId}`;
  const whenWhere = `<strong>${esc(when(ctx))}</strong> · ${place}`;
  const portalUrl = `${ctx.siteUrl}/e/${e.slug}`;
  /** The join line for confirmed people: the portal for hub events, the meeting link for other online events. */
  const joinLine = (fallback: string) =>
    e.hub
      ? "Everything happens in the event portal: sessions, tasks and your pass. To join a call, open the portal and tap Join."
      : e.isOnline && e.meetingUrl
        ? `Join link: <a href="${esc(e.meetingUrl)}">${esc(e.meetingUrl)}</a>`
        : fallback;
  const confirmedCta = e.hub
    ? { label: "Open the event portal", href: portalUrl }
    : { label: e.isOnline ? "View event" : "Show my QR ticket", href: e.isOnline ? eventUrl : ticketUrl };

  let subject: string;
  let heading: string;
  let paras: string[];
  let cta: { label: string; href: string } | undefined;

  switch (kind) {
    case "confirmed":
    case "promoted":
      subject = kind === "promoted" ? `A seat opened up: you're in for ${e.title}` : `You're registered: ${e.title}`;
      heading = kind === "promoted" ? `Good news, ${ctx.user.name.split(" ")[0]}: a seat opened up!` : `You're in for ${e.title}`;
      paras = [
        kind === "promoted" ? `Someone cancelled, so you've moved off the waitlist for <strong>${title}</strong>.` : `Hi ${first}, your seat for <strong>${title}</strong> is confirmed.`,
        whenWhere,
        joinLine("Show the QR ticket at the door. It's on your dashboard, and a screenshot works too."),
        "Can't make it? Please cancel from your dashboard so someone on the waitlist gets your seat.",
      ];
      cta = confirmedCta;
      break;
    case "reminder": {
      subject = `Tomorrow: ${e.title}`;
      heading = `See you tomorrow, ${ctx.user.name.split(" ")[0] || "there"}`;
      const prep = prepItems(e.prepMd ?? "").slice(0, 8);
      paras = [
        `A quick reminder that <strong>${title}</strong> is coming up.`,
        whenWhere,
        ...(prep.length > 0 ? [`<strong>Before you come:</strong><br>${prep.map((p) => `• ${esc(p)}`).join("<br>")}`] : []),
        joinLine("Have your QR ticket ready at the door. A screenshot works if the network is bad."),
        "Can't make it after all? Please cancel from your dashboard so someone on the waitlist gets your seat.",
      ];
      cta = confirmedCta;
      break;
    }
    case "waitlisted":
      subject = `You're on the waitlist: ${e.title}`;
      heading = "You're on the waitlist";
      paras = [
        `Hi ${first}, <strong>${title}</strong> is full right now, so we've added you to the waitlist.`,
        whenWhere,
        "If someone cancels, the next person in line gets their seat automatically and we'll email you straight away.",
      ];
      cta = { label: "View event", href: eventUrl };
      break;
    case "cancelled":
      subject = `Registration cancelled: ${e.title}`;
      heading = "Your registration was cancelled";
      paras = [`Hi ${first}, your registration for <strong>${title}</strong> (${esc(when(ctx))}) has been cancelled.`, "Changed your mind? You can register again while registration is open."];
      cta = { label: "View event", href: eventUrl };
      break;
    case "event_cancelled":
      subject = `Event cancelled: ${e.title}`;
      heading = `${e.title} has been cancelled`;
      paras = [
        `Hi ${first}, we're sorry: <strong>${title}</strong>, planned for ${esc(when(ctx))}, has been cancelled by the organisers.`,
        "Follow @gdg.geu on Instagram for the new date and upcoming events.",
      ];
      cta = { label: "See upcoming events", href: `${ctx.siteUrl}/events` };
      break;
  }

  const html = layout(ctx, heading, paras, cta);
  const text = [heading, "", ...paras.map(plain), "", cta ? `${cta.label}: ${cta.href}` : "", "", "— GDG on Campus Graphic Era University"].join("\n");
  return { to: ctx.user.email, subject, text, html };
}
