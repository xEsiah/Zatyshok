import {
  CALENDAR_TIMEZONE,
  Moment,
  MOMENTS,
  MOMENT_START_HOUR,
  momentFromHour,
} from "./constants.js";

/**
 * Offre le décalage UTC (minutes) d'un fuseau à une date/heure murale donnée.
 * Brute-force : on sonde les décalages possibles jusqu'à ce que le formatage
 * Intl restitue exactement l'heure murale demandée (gère l'heure d'été).
 */
const getTzOffsetMinutes = (
  timeZone: string,
  y: number,
  mo: number,
  d: number,
  h: number,
): number => {
  try {
    for (let off = -840; off <= 840; off += 30) {
      const probe = new Date(Date.UTC(y, mo, d, h, 0) - off * 60000);
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).formatToParts(probe);
      const map: Record<string, string> = {};
      for (const p of parts) map[p.type] = p.value;
      const hour24 = Number(map.hour === "24" ? "0" : map.hour);
      if (
        map.year === String(y) &&
        map.month === String(mo + 1).padStart(2, "0") &&
        map.day === String(d).padStart(2, "0") &&
        hour24 === h &&
        Number(map.minute) === 0
      ) {
        return off;
      }
    }
  } catch {
    /* fuseau inconnu : on retombe sur 0 */
  }
  return 0;
};

const formatInTz = (utcMs: number): { date: string; hour: number; minute: number } => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CALENDAR_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(utcMs));
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;
  return {
    date: `${map.year}-${map.month}-${map.day}`,
    hour: Number(map.hour === "24" ? "0" : map.hour),
    minute: Number(map.minute),
  };
};

const pad2 = (n: number): string => String(n).padStart(2, "0");

/** Heure murale `HH:MM` d'une date UTC dans le fuseau de l'app. */
export const formatTimeInTz = (utcMs: number): string => {
  const local = formatInTz(utcMs);
  return `${pad2(local.hour)}:${pad2(local.minute)}`;
};

/** Valide une heure `HH:MM` sur 24 h. */
export const isValidTime = (value: unknown): value is string =>
  typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Normalise une heure reçue de l'API (`09:00`, `09:00:00`, vide…). */
export const normalizeTime = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value.trim());
  return m ? `${m[1]}:${m[2]}` : null;
};

/** Normalise une date (chaîne ISO ou objet Date de mysql2) en `YYYY-MM-DD`. */
export const toDateString = (value: unknown): string => {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
  }
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  return "";
};

/** Zatyshok → externe : date + moment → début/fin d'un événement d'1 h. */
export const momentToDateTimeRange = (
  date: unknown,
  moment: Moment,
): { dateTime: string; endDateTime: string; timeZone: string } => {
  const dateStr = toDateString(date);
  const hour = MOMENT_START_HOUR[moment] ?? 9;
  const endHour = (hour + 1) % 24;
  const endDate = hour + 1 >= 24 ? addDays(dateStr, 1) : dateStr;
  return {
    dateTime: `${dateStr}T${pad2(hour)}:00:00`,
    endDateTime: `${endDate}T${pad2(endHour)}:00:00`,
    timeZone: CALENDAR_TIMEZONE,
  };
};

/**
 * Zatyshok → externe : date + heures de début/fin réelles → événement.
 * Sans heure de fin valide, la durée par défaut est d'une heure. Une fin
 * antérieure ou égale au début est interprétée comme le lendemain.
 * Renvoie null si la date ou l'heure de début est invalide (l'appelant
 * retombe alors sur le créneau du moment).
 */
export const timeToDateTimeRange = (
  date: unknown,
  startTime: string | null | undefined,
  endTime?: string | null,
): { dateTime: string; endDateTime: string; timeZone: string } | null => {
  const dateStr = toDateString(date);
  if (!dateStr || !isValidTime(startTime)) return null;

  const startHour = Number(startTime.slice(0, 2));
  const startMinute = Number(startTime.slice(3, 5));
  const startTotal = startHour * 60 + startMinute;

  let endTotal = startTotal + 60;
  if (isValidTime(endTime) && endTime !== startTime) {
    endTotal = Number(endTime.slice(0, 2)) * 60 + Number(endTime.slice(3, 5));
    if (endTotal <= startTotal) endTotal += 1440;
  }

  const dayOffset = Math.floor(endTotal / 1440);
  const endHour = Math.floor((endTotal % 1440) / 60);
  const endMinute = endTotal % 60;

  return {
    dateTime: `${dateStr}T${pad2(startHour)}:${pad2(startMinute)}:00`,
    endDateTime: `${addDays(dateStr, dayOffset)}T${pad2(endHour)}:${pad2(endMinute)}:00`,
    timeZone: CALENDAR_TIMEZONE,
  };
};

export const addDays = (dateStr: string, days: number): string => {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const parseNaiveDateTime = (
  value: string,
): { y: number; mo: number; d: number; h: number; mi: number } | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (!m) return null;
  return {
    y: Number(m[1]),
    mo: Number(m[2]) - 1,
    d: Number(m[3]),
    h: Number(m[4]),
    mi: Number(m[5] ?? 0),
  };
};

/**
 * Externe → Zatyshok : un dateTime ISO (naïf, offset ou Z) + son fuseau
 * → { date, moment, startTime } dans le fuseau de l'app.
 */
export const dateTimeToDateAndMoment = (
  dateTime: string | null | undefined,
  sourceTimeZone?: string | null,
): { date: string; moment: Moment; startTime: string } | null => {
  if (!dateTime) return null;
  const naive = parseNaiveDateTime(dateTime);
  if (!naive) return null;

  const { y, mo, d, h, mi } = naive;
  const isUtc = dateTime.endsWith("Z");
  const hasOffset = /[+-]\d{2}:\d{2}$/.test(dateTime);
  const srcTz = isUtc || hasOffset ? "UTC" : sourceTimeZone || CALENDAR_TIMEZONE;

  let utcMs: number;
  if (isUtc) {
    utcMs = Date.UTC(y, mo, d, h, mi);
  } else if (hasOffset) {
    utcMs = new Date(dateTime).getTime();
  } else {
    utcMs = Date.UTC(y, mo, d, h, mi) - getTzOffsetMinutes(srcTz, y, mo, d, h) * 60000;
  }

  const local = formatInTz(utcMs);
  return {
    date: local.date,
    moment: momentFromHour(local.hour),
    startTime: `${pad2(local.hour)}:${pad2(local.minute)}`,
  };
};

/**
 * Parse un DTSTART/DTEND iCal : `YYYYMMDD` (all-day), `YYYYMMDDTHHMMSS[Z]`
 * (flottant ou UTC) avec TZID optionnel.
 */
export const parseIcalDateTime = (
  value: string | undefined | null,
  tzid?: string | null,
): { date: string; moment: Moment; startTime: string | null } | null => {
  if (!value) return null;
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/.exec(value);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  if (mo < 0 || mo > 11 || d < 1 || d > 31) return null;

  // All-day : date seule, moment par défaut ou propriété étendue (gérée en amont).
  if (!m[4]) {
    return { date: `${m[1]}-${m[2]}-${m[3]}`, moment: "morning", startTime: null };
  }

  const h = Number(m[4]);
  const mi = Number(m[5] ?? 0);
  if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
  const isUtc = m[7] === "Z";

  let utcMs: number;
  if (isUtc) {
    utcMs = Date.UTC(y, mo, d, h, mi);
  } else {
    utcMs =
      Date.UTC(y, mo, d, h, mi) - getTzOffsetMinutes(tzid || CALENDAR_TIMEZONE, y, mo, d, h) * 60000;
  }

  const local = formatInTz(utcMs);
  return {
    date: local.date,
    moment: momentFromHour(local.hour),
    startTime: `${pad2(local.hour)}:${pad2(local.minute)}`,
  };
};

export const isValidMoment = (value: string | null | undefined): value is Moment =>
  typeof value === "string" && (MOMENTS as string[]).includes(value);

export const isTodayOrFuture = (dateStr: string): boolean =>
  dateStr >= new Date().toISOString().slice(0, 10);
