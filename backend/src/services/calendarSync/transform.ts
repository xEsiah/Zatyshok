import { Moment, isSyncedCategory } from "./constants.js";
import { ruleToRRULE, rruleToRule } from "./recurrence.js";
import {
  dateTimeToDateAndMoment,
  isValidMoment,
  momentToDateTimeRange,
  parseIcalDateTime,
} from "./timeParser.js";
import { buildIcalEvent, ParsedIcalEvent } from "./appleClient.js";

/** Forme canonique d'une entrée calendrier Zatyshok. */
export interface ZEntry {
  id: number;
  text: string;
  date: string;
  moment: Moment;
  category: string;
  entry_type?: string;
  media_url?: string | null;
  is_recurring: number | boolean;
  recurrence_rule: string | null;
  updated_at?: string | Date | null;
  [key: string]: unknown;
}

/** Résultat de transformation externe → Zatyshok. */
export interface ZEntryPatch {
  text: string;
  date: string;
  moment: Moment;
  category: "event" | "goal";
  is_recurring: number;
  recurrence_rule: string | null;
}

/* ----------------------------- Push ----------------------------- */

/** Zatyshok → ressource d'événement Google Calendar. */
export const entryToGoogleEvent = (entry: ZEntry): Record<string, unknown> => {
  const moment = isValidMoment(entry.moment) ? entry.moment : "morning";
  const { dateTime, endDateTime, timeZone } = momentToDateTimeRange(entry.date, moment);

  const event: Record<string, unknown> = {
    summary: entry.text,
    start: { dateTime, timeZone },
    end: { dateTime: endDateTime, timeZone },
    extendedProperties: {
      private: {
        zatyshokMoment: moment,
        zatyshokCategory: entry.category,
      },
    },
    status: "confirmed",
  };

  const rrule = entry.is_recurring ? ruleToRRULE(entry.recurrence_rule) : null;
  if (rrule) event.recurrence = [`RRULE:${rrule}`];

  return event;
};

/** Zatyshok → texte iCal (VEVENT flottant, UID stable). */
export const entryToIcal = (entry: ZEntry, uid: string): string => {
  const moment = isValidMoment(entry.moment) ? entry.moment : "morning";
  const { dateTime, endDateTime } = momentToDateTimeRange(entry.date, moment);
  const local = (iso: string): string => iso.replace(/-/g, "").replace(/:/g, "");

  return buildIcalEvent({
    uid,
    summary: entry.text,
    dtstart: local(dateTime),
    dtend: local(endDateTime),
    moment,
    category: entry.category,
    rrule: entry.is_recurring ? ruleToRRULE(entry.recurrence_rule) : null,
  });
};

/* ----------------------------- Pull ----------------------------- */

/**
 * Événement Google → patch Zatyshok. Renvoie null si l'événement doit être
 * ignoré (récurrence complexe non mappable).
 */
export const googleEventToEntry = (event: any): ZEntryPatch | null => {
  const xProps: Record<string, string> = event.extendedProperties?.private ?? {};

  // Récurrence : seules les FREQ simples sont mappées, le reste est ignoré.
  let isRecurring = 0;
  let recurrenceRule: string | null = null;
  const rruleLine = (event.recurrence ?? []).find((r: string) => r.startsWith("RRULE:"));
  if (rruleLine) {
    const rrule = rruleLine.slice("RRULE:".length);
    const rule = rruleToRule(rrule);
    if (!rule) return null; // complexe → ignoré (limitation v1)
    isRecurring = 1;
    recurrenceRule = rule;
  }

  // Date + moment : all-day ou dateTime (+ propriétés étendues prioritaires).
  let date: string | null = null;
  let moment: Moment = "morning";

  if (event.start?.date) {
    date = event.start.date;
  } else if (event.start?.dateTime) {
    const parsed = dateTimeToDateAndMoment(event.start.dateTime, event.start.timeZone);
    if (!parsed) return null;
    date = parsed.date;
    moment = parsed.moment;
  } else {
    return null;
  }

  if (!date) return null;

  if (isValidMoment(xProps.zatyshokMoment)) moment = xProps.zatyshokMoment;

  const category: "event" | "goal" = isSyncedCategory(xProps.zatyshokCategory)
    ? (xProps.zatyshokCategory as "event" | "goal")
    : "event";

  return {
    text: typeof event.summary === "string" && event.summary.trim() ? event.summary : "(sans titre)",
    date,
    moment,
    category,
    is_recurring: isRecurring,
    recurrence_rule: recurrenceRule,
  };
};

/** Objet CalDAV → patch Zatyshok (null si ignoré). */
export const icalToEntry = (parsed: ParsedIcalEvent): ZEntryPatch | null => {
  if (!parsed.dtstartValue) return null;
  if (parsed.status === "CANCELLED") return null;

  let isRecurring = 0;
  let recurrenceRule: string | null = null;
  if (parsed.rrule) {
    const rule = rruleToRule(parsed.rrule);
    if (!rule) return null; // récurrence complexe → ignoré
    isRecurring = 1;
    recurrenceRule = rule;
  }

  const parsedDt = parseIcalDateTime(parsed.dtstartValue, parsed.dtstartTzid);
  if (!parsedDt) return null;

  let moment = parsedDt.moment;
  if (isValidMoment(parsed.zatyshokMoment)) moment = parsed.zatyshokMoment;

  const category: "event" | "goal" = isSyncedCategory(parsed.zatyshokCategory)
    ? (parsed.zatyshokCategory as "event" | "goal")
    : "event";

  return {
    text: parsed.summary.trim() ? parsed.summary : "(sans titre)",
    date: parsedDt.date,
    moment,
    category,
    is_recurring: isRecurring,
    recurrence_rule: recurrenceRule,
  };
};
