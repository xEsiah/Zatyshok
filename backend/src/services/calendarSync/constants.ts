export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo";
export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
export const GOOGLE_CALENDAR_API = "https://www.googleapis.com/calendar/v3";

export const GOOGLE_REDIRECT_URI =
  process.env.GOOGLE_REDIRECT_URI ??
  "https://api-zatyshok.esiah.dev/google/callback";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  "profile",
  "https://www.googleapis.com/auth/calendar",
];

export const APPLE_CALDAV_URL = "https://caldav.icloud.com";

export const CALENDAR_TIMEZONE = process.env.CALENDAR_TIMEZONE ?? "Europe/Paris";

export type Moment = "morning" | "afternoon" | "evening" | "night";

export const MOMENTS: Moment[] = ["morning", "afternoon", "evening", "night"];

/** Heure de début (et durée 1 h) associée à chaque moment côté externe. */
export const MOMENT_START_HOUR: Record<Moment, number> = {
  morning: 9,
  afternoon: 14,
  evening: 19,
  night: 21,
};

/** Fenêtres de reconversion heure → moment. */
export const momentFromHour = (hour: number): Moment => {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
};

/** Seules ces catégories sont synchronisées (les notes restent privées). */
export const SYNCED_CATEGORIES: ReadonlyArray<string> = ["event", "goal"];

export const isSyncedCategory = (category: string | null | undefined): boolean =>
  typeof category === "string" && SYNCED_CATEGORIES.includes(category);
