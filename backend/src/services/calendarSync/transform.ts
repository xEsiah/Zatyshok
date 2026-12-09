import { Moment, isSyncedCategory } from "./constants.js";
import { ruleToRRULE, rruleToRule } from "./recurrence.js";
import {
  addDays,
  dateTimeToDateAndMoment,
  isValidMoment,
  isValidTime,
  momentToDateTimeRange,
  parseIcalDateTime,
  timeToDateTimeRange,
  toDateString,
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
  all_day?: number | boolean;
  start_time?: string | null;
  end_time?: string | null;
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
  all_day: number;
  start_time: string | null;
  end_time: string | null;
}

/* ----------------------------- Push ----------------------------- */

/** Zatyshok → ressource d'événement Google Calendar. */
export const entryToGoogleEvent = (entry: ZEntry): Record<string, unknown> => {
  const allDay = Boolean(entry.all_day);
  const dateStr = toDateString(entry.date);

  const event: Record<string, unknown> = {
    summary: entry.text,
    extendedProperties: {
      private: allDay
        ? { zatyshokAllDay: "1", zatyshokCategory: entry.category }
        : {
            zatyshokMoment: isValidMoment(entry.moment) ? entry.moment : "morning",
            zatyshokCategory: entry.category,
          },
    },
    status: "confirmed",
  };

  if (allDay) {
    // Événement jour entier : date seule, fin exclusive (J+1), pas de créneau.
    event.start = { date: dateStr };
    event.end = { date: addDays(dateStr, 1) };
  } else {
    const range = isValidTime(entry.start_time)
      ? timeToDateTimeRange(entry.date, entry.start_time, entry.end_time)
      : null;
    const moment = isValidMoment(entry.moment) ? entry.moment : "morning";
    const { dateTime, endDateTime, timeZone } =
      range ?? momentToDateTimeRange(entry.date, moment);
    event.start = { dateTime, timeZone };
    event.end = { dateTime: endDateTime, timeZone };
  }

  const rrule = entry.is_recurring ? ruleToRRULE(entry.recurrence_rule) : null;
  if (rrule) event.recurrence = [`RRULE:${rrule}`];

  return event;
};

/** Zatyshok → texte iCal (VEVENT flottant, UID stable). */
export const entryToIcal = (entry: ZEntry, uid: string): string => {
  const allDay = Boolean(entry.all_day);
  const dateStr = toDateString(entry.date);

  if (allDay) {
    return buildIcalEvent({
      uid,
      summary: entry.text,
      dtstart: dateStr.replace(/-/g, ""),
      dtend: addDays(dateStr, 1).replace(/-/g, ""),
      allDay: true,
      category: entry.category,
      rrule: entry.is_recurring ? ruleToRRULE(entry.recurrence_rule) : null,
    });
  }

  const moment = isValidMoment(entry.moment) ? entry.moment : "morning";
  const range = isValidTime(entry.start_time)
    ? timeToDateTimeRange(entry.date, entry.start_time, entry.end_time)
    : null;
  const { dateTime, endDateTime } = range ?? momentToDateTimeRange(entry.date, moment);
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
  let allDay = 0;
  let startTime: string | null = null;
  let endTime: string | null = null;

  if (event.start?.date) {
    date = event.start.date;
    allDay = 1; // pas d'heure → événement jour entier, aucun créneau
  } else if (event.start?.dateTime) {
    const parsed = dateTimeToDateAndMoment(event.start.dateTime, event.start.timeZone);
    if (!parsed) return null;
    date = parsed.date;
    moment = parsed.moment;
    startTime = parsed.startTime;
    endTime =
      dateTimeToDateAndMoment(
        event.end?.dateTime,
        event.end?.timeZone ?? event.start.timeZone,
      )?.startTime ?? null;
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
    all_day: allDay,
    start_time: allDay ? null : startTime,
    end_time: allDay ? null : endTime,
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

  const endTime =
    parsed.dtendValue && parsed.dtendValue.includes("T")
      ? (parseIcalDateTime(parsed.dtendValue, parsed.dtstartTzid)?.startTime ?? null)
      : null;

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
    all_day: parsed.isAllDay ? 1 : 0,
    start_time: parsed.isAllDay ? null : parsedDt.startTime,
    end_time: parsed.isAllDay ? null : endTime,
  };
};
