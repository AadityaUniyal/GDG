/**
 * Per-event look and hub features, stored as jsonb on `events`. Plain TypeScript with no database imports, so the
 * Console's client components can use the constants and defaults too.
 */
/** Colour family for an event's card, banner and hub (one family per piece, from the brand guide). */
export const EVENT_COLOURS = ["blue", "green", "yellow", "red"] as const;
export type EventColour = (typeof EVENT_COLOURS)[number];

/** Banner templates from the GDG on Campus brand guide. */
export const EVENT_BANNERS = ["upcoming", "join", "agenda", "community", "photo", "celebrate"] as const;
export type EventBanner = (typeof EVENT_BANNERS)[number];

/**
 * Hub look. "gdg" is the standard hub; "git" adds the open-source look (commit-graph journey, branch lines and the
 * Pixel mascot). Any event can use either: the event itself is only data.
 */
export const EVENT_SKINS = ["gdg", "git"] as const;
export type EventSkin = (typeof EVENT_SKINS)[number];

/** How an event looks: stored in `events.theme`. Read it through `resolveTheme` so older rows get defaults. */
export type EventTheme = {
  colour: EventColour;
  banner: EventBanner;
  /** One emoji shown on the card and hub header; "" = none. */
  emoji: string;
  /** Optional https image for the "photo" banner. */
  bannerImageUrl: string | null;
  /** Hub skin. Rows saved before skins existed read as "gdg". */
  skin: EventSkin;
};

export const LEADERBOARD_VISIBILITY = ["public", "anonymous", "hidden"] as const;
export type LeaderboardVisibility = (typeof LEADERBOARD_VISIBILITY)[number];

/** Which hub modules an event has switched on: stored in `events.features`. Read it through `resolveFeatures`. */
export type EventFeatures = {
  challenges: boolean;
  leaderboard: boolean;
  /** public: names shown; anonymous: participants see ranks without other people's names; hidden: staff only. */
  leaderboardVisibility: LeaderboardVisibility;
  /** Frozen: participants see the board as it was when frozen (for the final hour). */
  leaderboardFrozen: boolean;
  announcements: boolean;
  agenda: boolean;
  resources: boolean;
  /** The event has its own hub at /e/<slug> for confirmed participants. */
  hub: boolean;
  /** GitHub projects tab in the hub (admins paste repo links; the hub fetches the rest). */
  projects: boolean;
  /** Points for each online session a participant marks "I'm here" on (0 = none). */
  attendancePoints: number;
  /** When the board was frozen (ISO time), so participants see the scores from that moment. Set by the server. */
  leaderboardFrozenAt: string | null;
};

export const DEFAULT_EVENT_THEME: EventTheme = { colour: "blue", banner: "upcoming", emoji: "", bannerImageUrl: null, skin: "gdg" };
export const DEFAULT_EVENT_FEATURES: EventFeatures = {
  challenges: false,
  leaderboard: false,
  leaderboardVisibility: "public",
  leaderboardFrozen: false,
  announcements: true,
  agenda: true,
  resources: true,
  hub: false,
  projects: false,
  attendancePoints: 0,
  leaderboardFrozenAt: null,
};

/** Fill missing or unknown keys with defaults, so a row saved before a key existed still reads correctly. */
export function resolveTheme(raw: unknown): EventTheme {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof EventTheme, unknown>>;
  return {
    colour: EVENT_COLOURS.includes(r.colour as EventColour) ? (r.colour as EventColour) : DEFAULT_EVENT_THEME.colour,
    banner: EVENT_BANNERS.includes(r.banner as EventBanner) ? (r.banner as EventBanner) : DEFAULT_EVENT_THEME.banner,
    emoji: typeof r.emoji === "string" ? r.emoji : DEFAULT_EVENT_THEME.emoji,
    bannerImageUrl: typeof r.bannerImageUrl === "string" && r.bannerImageUrl ? r.bannerImageUrl : null,
    skin: EVENT_SKINS.includes(r.skin as EventSkin) ? (r.skin as EventSkin) : DEFAULT_EVENT_THEME.skin,
  };
}

export function resolveFeatures(raw: unknown): EventFeatures {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof EventFeatures, unknown>>;
  const bool = (k: "challenges" | "leaderboard" | "leaderboardFrozen" | "announcements" | "agenda" | "resources" | "hub" | "projects") =>
    typeof r[k] === "boolean" ? (r[k] as boolean) : DEFAULT_EVENT_FEATURES[k];
  return {
    challenges: bool("challenges"),
    leaderboard: bool("leaderboard"),
    leaderboardVisibility: LEADERBOARD_VISIBILITY.includes(r.leaderboardVisibility as LeaderboardVisibility)
      ? (r.leaderboardVisibility as LeaderboardVisibility)
      : DEFAULT_EVENT_FEATURES.leaderboardVisibility,
    leaderboardFrozen: bool("leaderboardFrozen"),
    announcements: bool("announcements"),
    agenda: bool("agenda"),
    resources: bool("resources"),
    hub: bool("hub"),
    projects: bool("projects"),
    attendancePoints:
      typeof r.attendancePoints === "number" && Number.isInteger(r.attendancePoints) && r.attendancePoints >= 0 && r.attendancePoints <= 100
        ? r.attendancePoints
        : 0,
    leaderboardFrozenAt: r.leaderboardFrozen === true && typeof r.leaderboardFrozenAt === "string" ? r.leaderboardFrozenAt : null,
  };
}
