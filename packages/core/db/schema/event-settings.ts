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

/** How an event looks: stored in `events.theme`. Read it through `resolveTheme` so older rows get defaults. */
export type EventTheme = {
  colour: EventColour;
  banner: EventBanner;
  /** One emoji shown on the card and hub header; "" = none. */
  emoji: string;
  /** Optional https image for the "photo" banner. */
  bannerImageUrl: string | null;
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
};

export const DEFAULT_EVENT_THEME: EventTheme = { colour: "blue", banner: "upcoming", emoji: "", bannerImageUrl: null };
export const DEFAULT_EVENT_FEATURES: EventFeatures = {
  challenges: false,
  leaderboard: false,
  leaderboardVisibility: "public",
  leaderboardFrozen: false,
  announcements: true,
  agenda: true,
  resources: true,
};

/** Fill missing or unknown keys with defaults, so a row saved before a key existed still reads correctly. */
export function resolveTheme(raw: unknown): EventTheme {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof EventTheme, unknown>>;
  return {
    colour: EVENT_COLOURS.includes(r.colour as EventColour) ? (r.colour as EventColour) : DEFAULT_EVENT_THEME.colour,
    banner: EVENT_BANNERS.includes(r.banner as EventBanner) ? (r.banner as EventBanner) : DEFAULT_EVENT_THEME.banner,
    emoji: typeof r.emoji === "string" ? r.emoji : DEFAULT_EVENT_THEME.emoji,
    bannerImageUrl: typeof r.bannerImageUrl === "string" && r.bannerImageUrl ? r.bannerImageUrl : null,
  };
}

export function resolveFeatures(raw: unknown): EventFeatures {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof EventFeatures, unknown>>;
  const bool = (k: Exclude<keyof EventFeatures, "leaderboardVisibility">) =>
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
  };
}
