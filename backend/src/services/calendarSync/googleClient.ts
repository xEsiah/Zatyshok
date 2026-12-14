import crypto from "crypto";
import db from "../../config/db.js";
import {
  GOOGLE_AUTH_URL,
  GOOGLE_CALENDAR_API,
  GOOGLE_REDIRECT_URI,
  GOOGLE_REVOKE_URL,
  GOOGLE_SCOPES,
  GOOGLE_TOKEN_URL,
  GOOGLE_TOKENINFO_URL,
} from "./constants.js";

interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  id_token?: string;
  expires_in?: number;
}

export interface GoogleIdProfile {
  sub: string;
  email?: string;
  email_verified?: string;
  name?: string;
}

export interface GoogleUserLike {
  id: number;
  google_access_token?: string | null;
  google_refresh_token?: string | null;
}

/** Construit l'URL d'autorisation Google (consent unique login + calendrier). */
export const buildGoogleAuthUrl = (state: string): string => {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID as string,
    redirect_uri: GOOGLE_REDIRECT_URI,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
};

export const exchangeCodeForTokens = async (code: string): Promise<GoogleTokenResponse> => {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID as string,
      client_secret: process.env.GOOGLE_CLIENT_SECRET as string,
      redirect_uri: GOOGLE_REDIRECT_URI,
      grant_type: "authorization_code",
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Échange de code Google échoué: ${JSON.stringify(data)}`);
  }
  return data;
};

export const refreshGoogleAccessToken = async (refreshToken: string): Promise<string> => {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID as string,
      client_secret: process.env.GOOGLE_CLIENT_SECRET as string,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    const err = new Error(`Refresh Google échoué: ${JSON.stringify(data)}`) as Error & {
      invalidGrant?: boolean;
    };
    err.invalidGrant = /invalid_grant|revoked/i.test(JSON.stringify(data));
    throw err;
  }
  return data.access_token;
};

export const revokeGoogleToken = async (token: string): Promise<void> => {
  try {
    await fetch(GOOGLE_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
    });
  } catch {
    /* la révocation est best-effort */
  }
};

export const getGoogleIdProfile = async (idToken: string): Promise<GoogleIdProfile> => {
  const res = await fetch(`${GOOGLE_TOKENINFO_URL}?id_token=${encodeURIComponent(idToken)}`);
  const data = await res.json();
  if (!res.ok || !data.sub) {
    throw new Error(`ID token Google invalide: ${JSON.stringify(data)}`);
  }
  return data;
};

/**
 * Appel authentifié à l'API Calendar avec rafraîchissement automatique du
 * token d'accès (comme executeSpotify pour Spotify).
 */
export const googleApiFetch = async (
  user: GoogleUserLike,
  path: string,
  init: RequestInit = {},
  retry = true,
): Promise<Response> => {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${user.google_access_token}`,
    ...((init.headers as Record<string, string> | undefined) ?? {}),
  };

  let res = await fetch(`${GOOGLE_CALENDAR_API}${path}`, { ...init, headers });

  if (res.status === 401 && user.google_refresh_token && retry) {
    const fresh = await refreshGoogleAccessToken(user.google_refresh_token);
    await db.execute("UPDATE users SET google_access_token = ? WHERE id = ?", [
      fresh,
      user.id,
    ]);
    user.google_access_token = fresh;
    headers.Authorization = `Bearer ${fresh}`;
    res = await fetch(`${GOOGLE_CALENDAR_API}${path}`, { ...init, headers });
  }
  return res;
};

const jsonHeaders = { "Content-Type": "application/json" };

/** Liste les événements (incrementale via syncToken, sinon full à partir de timeMin). */
export const googleListEvents = async (
  user: GoogleUserLike,
  calendarId: string,
  opts: { syncToken?: string | null; timeMin?: string | null } = {},
): Promise<any[]> => {
  const items: any[] = [];
  let pageToken: string | null = null;

  do {
    const params = new URLSearchParams();
    params.set("singleEvents", "false");
    params.set("maxResults", "2500");
    // Indispensable pour la synchro 2-sens : sans `showDeleted`, Google ne
    // renvoie pas les événements supprimés (`status: "cancelled"`), et la
    // suppression côté Google Calendar ne se propage jamais vers Zatyshok.
    params.set("showDeleted", "true");
    if (opts.syncToken) params.set("syncToken", opts.syncToken);
    else if (opts.timeMin) params.set("timeMin", opts.timeMin);
    if (pageToken) params.set("pageToken", pageToken);

    const res = await googleApiFetch(
      user,
      `/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`,
    );
    const data = await res.json();
    if (!res.ok) {
      const err = new Error(`Google list échoué: ${JSON.stringify(data)}`) as Error & {
        gone?: boolean;
      };
      err.gone = res.status === 410;
      throw err;
    }
    items.push(...(data.items ?? []));
    pageToken = data.nextPageToken ?? null;
  } while (pageToken);

  return items;
};

export const googleGetNextSyncToken = async (
  user: GoogleUserLike,
  calendarId: string,
): Promise<string | null> => {
  const res = await googleApiFetch(
    user,
    `/calendars/${encodeURIComponent(calendarId)}/events?maxResults=1&singleEvents=false`,
  );
  const data = await res.json();
  if (!res.ok) throw new Error(`Google syncToken échoué: ${JSON.stringify(data)}`);
  return data.nextSyncToken ?? null;
};

export const googleInsertEvent = async (
  user: GoogleUserLike,
  calendarId: string,
  event: unknown,
): Promise<any> => {
  const res = await googleApiFetch(user, `/calendars/${encodeURIComponent(calendarId)}/events`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify(event),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Google insert échoué: ${JSON.stringify(data)}`);
  return data;
};

export const googleUpdateEvent = async (
  user: GoogleUserLike,
  calendarId: string,
  eventId: string,
  event: unknown,
): Promise<any> => {
  const res = await googleApiFetch(
    user,
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { method: "PUT", headers: jsonHeaders, body: JSON.stringify(event) },
  );
  const data = await res.json();
  if (!res.ok) throw new Error(`Google update échoué: ${JSON.stringify(data)}`);
  return data;
};

export const googleDeleteEvent = async (
  user: GoogleUserLike,
  calendarId: string,
  eventId: string,
): Promise<boolean> => {
  const res = await googleApiFetch(
    user,
    `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    { method: "DELETE" },
  );
  if (res.status === 404 || res.status === 410) return false;
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Google delete échoué (${res.status}): ${text}`);
  }
  return true;
};

/** Liste les calendriers du compte Google. */
export const googleListCalendars = async (user: GoogleUserLike): Promise<any[]> => {
  const res = await googleApiFetch(user, "/users/me/calendarList?maxResults=250");
  const data = await res.json();
  if (!res.ok) throw new Error(`Google calendarList échoué: ${JSON.stringify(data)}`);
  return data.items ?? [];
};

/** Met en place (ou renouvelle) le canal de surveillance push. */
export const googleSetupWatch = async (
  user: GoogleUserLike & { google_calendar_id?: string | null },
): Promise<void> => {
  const calendarId = user.google_calendar_id;
  if (!calendarId) return;

  const apiUrl = process.env.API_URL;
  if (!apiUrl || !apiUrl.startsWith("https://")) {
    // Google exige un webhook HTTPS public : en dev (localhost), le push est
    // impossible — le polling incrémental (10 min) prend le relais.
    console.warn(
      "[SYNC] Push Google désactivé : API_URL doit être une URL HTTPS publique (dev → polling 10 min)",
    );
    return;
  }

  const channelId = `zatyshok-${user.id}-${crypto.randomUUID()}`;
  const res = await googleApiFetch(user, `/calendars/${encodeURIComponent(calendarId)}/events/watch`, {
    method: "POST",
    headers: jsonHeaders,
    body: JSON.stringify({
      id: channelId,
      type: "web_hook",
      address: `${process.env.API_URL}/google/notifications`,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Google watch échoué: ${JSON.stringify(data)}`);

  await db.execute(
    "UPDATE users SET google_channel_id = ?, google_channel_expiry = FROM_UNIXTIME(?) WHERE id = ?",
    [channelId, Math.floor(Number(data.expiration) / 1000), user.id],
  );
};

/** Arrête le canal de surveillance (déconnexion). */
export const googleStopWatch = async (
  user: GoogleUserLike & { google_channel_id?: string | null },
): Promise<void> => {
  if (!user.google_channel_id) return;
  try {
    await googleApiFetch(user, "/channels/stop", {
      method: "POST",
      headers: jsonHeaders,
      body: JSON.stringify({ id: user.google_channel_id, resourceId: "" }),
    });
  } catch (err) {
    console.warn("[SYNC] stop watch channel:", err);
  }
};
