import crypto from "crypto";
import { createDAVClient } from "tsdav";
import { APPLE_CALDAV_URL } from "./constants.js";

/** Clé AES-256-GCM dérivée de APPLE_ENC_KEY (SHA-256 → 32 octets). */
const encryptionKey = (): Buffer =>
  crypto
    .createHash("sha256")
    .update(process.env.APPLE_ENC_KEY ?? "zatyshok-dev-key")
    .digest();

/** Chiffre le mot de passe spécifique Apple : `iv.tag.cipher` en base64. */
export const encryptAppleSecret = (plain: string): string => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${enc.toString("base64")}`;
};

export const decryptAppleSecret = (blob: string): string => {
  const [ivB64, tagB64, dataB64] = blob.split(".");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Secret Apple corrompu");
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    encryptionKey(),
    Buffer.from(ivB64, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
};

export type AppleDavClient = Awaited<ReturnType<typeof createDAVClient>>;

export interface AppleCalendarInfo {
  href: string;
  name: string;
}

export const makeAppleClient = async (
  username: string,
  password: string,
): Promise<AppleDavClient> =>
  createDAVClient({
    serverUrl: APPLE_CALDAV_URL,
    credentials: { username, password },
    authMethod: "Basic",
    defaultAccountType: "caldav",
  });

const calendarDisplayName = (cal: any): string => {
  if (typeof cal.displayName === "string" && cal.displayName.trim()) {
    return cal.displayName;
  }
  if (typeof cal.description === "string" && cal.description.trim()) {
    return cal.description;
  }
  return "Calendrier iCloud";
};

export const listAppleCalendars = async (
  username: string,
  password: string,
): Promise<AppleCalendarInfo[]> => {
  const client = await makeAppleClient(username, password);
  const calendars = await client.fetchCalendars();
  return calendars.map((c) => ({
    href: c.url,
    name: calendarDisplayName(c),
  }));
};

export const getAppleCalendar = async (
  client: AppleDavClient,
  href: string,
): Promise<any> => {
  const calendars = await client.fetchCalendars();
  const found = calendars.find((c) => c.url === href);
  if (!found) throw new Error("Calendrier Apple introuvable");
  return found;
};

/* ------------------------------------------------------------------ */
/* iCal : génération & parsing (uniquement les champs dont on a besoin) */
/* ------------------------------------------------------------------ */

export const escapeIcalText = (text: string): string =>
  text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

export const unescapeIcalText = (text: string): string =>
  text
    .replace(/\\n/g, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");

/** Déplie les lignes iCal (folding RFC 5545) avant parsing. */
export const unfoldIcal = (ics: string): string => ics.replace(/\r?\n[ \t]/g, "");

export const buildIcalEvent = (params: {
  uid: string;
  summary: string;
  dtstart: string; // YYYYMMDDTHHMMSS flottant, ou YYYYMMDD si allDay
  dtend: string;
  allDay?: boolean;
  moment?: string | null;
  category?: string | null;
  rrule?: string | null;
}): string => {
  const startLine = params.allDay
    ? `DTSTART;VALUE=DATE:${params.dtstart}`
    : `DTSTART:${params.dtstart}`;
  const endLine = params.allDay
    ? `DTEND;VALUE=DATE:${params.dtend}`
    : `DTEND:${params.dtend}`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Zatyshok//Calendar Sync//FR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${params.uid}`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
    startLine,
    endLine,
    `SUMMARY:${escapeIcalText(params.summary)}`,
  ];
  if (params.moment) lines.push(`X-ZATYSHOK-MOMENT:${params.moment}`);
  if (params.category) lines.push(`X-ZATYSHOK-CATEGORY:${params.category}`);
  if (params.rrule) lines.push(`RRULE:${params.rrule}`);
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
};

export interface ParsedIcalEvent {
  uid: string | null;
  summary: string;
  dtstartValue: string | null;
  dtstartTzid: string | null;
  dtendValue: string | null;
  isAllDay: boolean;
  rrule: string | null;
  status: string | null;
  recurrenceId: boolean;
  zatyshokMoment: string | null;
  zatyshokCategory: string | null;
}

/** Extrait le premier VEVENT "maître" (sans RECURRENCE-ID) d'un objet iCal. */
export const parseIcalEvent = (ics: string): ParsedIcalEvent | null => {
  const unfolded = unfoldIcal(ics);
  // On ne traite que le VEVENT sans RECURRENCE-ID (les instances détachées sont ignorées).
  const veventMatch = /BEGIN:VEVENT([\s\S]*?)END:VEVENT/.exec(unfolded);
  if (!veventMatch) return null;
  const block = veventMatch[1];
  if (/^RECURRENCE-ID(?:;|:)/m.test(block)) return null;

  const pick = (regex: RegExp, group = 1): string | null => {
    const m = regex.exec(block);
    return m?.[group]?.trim() ?? null;
  };

  const dtstartLine = pick(/^DTSTART(?:;([^\r\n]*))?:([^\r\n]*)$/m, 0);
  let dtstartValue: string | null = null;
  let dtstartTzid: string | null = null;
  if (dtstartLine) {
    const tzidMatch = /TZID=([^:;\r\n]+)/i.exec(dtstartLine);
    dtstartTzid = tzidMatch?.[1] ?? null;
    dtstartValue = /:(\d{8}(?:T\d{6}Z?)?)\s*$/.exec(dtstartLine)?.[1] ?? null;
  }

  return {
    uid: pick(/^UID:(.+)$/m),
    summary: unescapeIcalText(pick(/^SUMMARY:(.+)$/m) ?? ""),
    dtstartValue,
    dtstartTzid,
    dtendValue: /^DTEND(?:;[^\r\n]*)?:(\d{8}(?:T\d{6}Z?)?)/m.exec(block)?.[1] ?? null,
    // Jour entier : DTSTART;VALUE=DATE (ou valeur sans partie horaire).
    isAllDay: Boolean(dtstartValue && !dtstartValue.includes("T")),
    rrule: pick(/^RRULE:(.+)$/m),
    status: pick(/^STATUS:(.+)$/m)?.toUpperCase() ?? null,
    recurrenceId: false,
    zatyshokMoment: pick(/^X-ZATYSHOK-MOMENT:(.+)$/m),
    zatyshokCategory: pick(/^X-ZATYSHOK-CATEGORY:(.+)$/m),
  };
};

/** Récupère l'etag d'un objet fraîchement créé (le PUT ne le renvoie pas toujours). */
export const fetchObjectEtag = async (
  client: AppleDavClient,
  calendar: any,
  href: string,
): Promise<string> => {
  try {
    const objects = await client.fetchCalendarObjects({ calendar, objectUrls: [href] });
    return objects[0]?.etag ?? "";
  } catch {
    return "";
  }
};
