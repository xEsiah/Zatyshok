import { describe, it, expect } from "vitest";
import { parseIcalEvent } from "./appleClient.js";
import {
  ZEntry,
  entryToGoogleEvent,
  entryToIcal,
  googleEventToEntry,
  icalToEntry,
} from "./transform.js";

const baseEntry: ZEntry = {
  id: 42,
  text: "Rendez-vous",
  date: "2026-12-07",
  moment: "morning",
  category: "event",
  entry_type: "text",
  media_url: null,
  is_recurring: 0,
  recurrence_rule: null,
  updated_at: "2026-12-07 09:00:00",
};

/* ------------------------- PUSH : Zatyshok → externe ------------------------ */

describe("entryToGoogleEvent", () => {
  it("mappe texte, créneau horaire et propriétés étendues", () => {
    const event = entryToGoogleEvent(baseEntry);
    expect(event.summary).toBe("Rendez-vous");
    expect(event.start).toEqual({ dateTime: "2026-12-07T09:00:00", timeZone: "Europe/Paris" });
    expect(event.end).toEqual({ dateTime: "2026-12-07T10:00:00", timeZone: "Europe/Paris" });
    expect((event.extendedProperties as any).private).toEqual({
      zatyshokMoment: "morning",
      zatyshokCategory: "event",
    });
    expect(event.recurrence).toBeUndefined();
  });

  it("préserve la catégorie goal dans les propriétés étendues", () => {
    const event = entryToGoogleEvent({ ...baseEntry, category: "goal", moment: "evening" });
    expect((event.extendedProperties as any).private.zatyshokCategory).toBe("goal");
    expect(event.start).toEqual({ dateTime: "2026-12-07T19:00:00", timeZone: "Europe/Paris" });
  });

  it("ajoute la RRULE pour une récurrence simple", () => {
    const event = entryToGoogleEvent({
      ...baseEntry,
      is_recurring: 1,
      recurrence_rule: "weekly",
    });
    expect(event.recurrence).toEqual(["RRULE:FREQ=WEEKLY"]);
  });

  it("utilise l'heure réelle quand start_time est renseignée", () => {
    const event = entryToGoogleEvent({ ...baseEntry, start_time: "07:45" });
    expect(event.start).toEqual({ dateTime: "2026-12-07T07:45:00", timeZone: "Europe/Paris" });
    expect(event.end).toEqual({ dateTime: "2026-12-07T08:45:00", timeZone: "Europe/Paris" });
  });

  it("respecte l'heure de fin explicite, y compris le lendemain", () => {
    const event = entryToGoogleEvent({ ...baseEntry, start_time: "07:45", end_time: "09:15" });
    expect(event.start).toEqual({ dateTime: "2026-12-07T07:45:00", timeZone: "Europe/Paris" });
    expect(event.end).toEqual({ dateTime: "2026-12-07T09:15:00", timeZone: "Europe/Paris" });

    const overnight = entryToGoogleEvent({ ...baseEntry, start_time: "23:00", end_time: "00:30" });
    expect(overnight.end).toEqual({ dateTime: "2026-12-08T00:30:00", timeZone: "Europe/Paris" });
  });

  it("exporte un jour entier en date seule (sans créneau horaire)", () => {
    const event = entryToGoogleEvent({ ...baseEntry, all_day: 1 });
    expect(event.start).toEqual({ date: "2026-12-07" });
    expect(event.end).toEqual({ date: "2026-12-08" });
    expect((event.extendedProperties as any).private.zatyshokMoment).toBeUndefined();
    expect((event.extendedProperties as any).private.zatyshokAllDay).toBe("1");
  });
});

describe("entryToIcal", () => {
  it("génère un VEVENT flottant avec UID stable et X-props", () => {
    const ical = entryToIcal(
      { ...baseEntry, text: "Objectif ; trimestre, Q1", category: "goal", moment: "evening" },
      "zatyshok-42-test@zatyshok",
    );
    expect(ical).toContain("BEGIN:VEVENT");
    expect(ical).toContain("UID:zatyshok-42-test@zatyshok");
    expect(ical).toContain("DTSTART:20261207T190000");
    expect(ical).toContain("DTEND:20261207T200000");
    expect(ical).toContain("X-ZATYSHOK-MOMENT:evening");
    expect(ical).toContain("X-ZATYSHOK-CATEGORY:goal");
    expect(ical).toContain("SUMMARY:Objectif \\; trimestre\\, Q1");
    expect(ical).not.toContain("RRULE");
  });

  it("ajoute la RRULE simple si récurrent", () => {
    const ical = entryToIcal(
      { ...baseEntry, is_recurring: 1, recurrence_rule: "daily" },
      "zatyshok-42@zatyshok",
    );
    expect(ical).toContain("RRULE:FREQ=DAILY");
  });

  it("utilise l'heure réelle quand start_time est renseignée", () => {
    const ical = entryToIcal(
      { ...baseEntry, start_time: "07:45" },
      "zatyshok-42@zatyshok",
    );
    expect(ical).toContain("DTSTART:20261207T074500");
    expect(ical).toContain("DTEND:20261207T084500");
  });

  it("utilise l'heure de fin explicite", () => {
    const ical = entryToIcal(
      { ...baseEntry, start_time: "07:45", end_time: "09:15" },
      "zatyshok-42@zatyshok",
    );
    expect(ical).toContain("DTSTART:20261207T074500");
    expect(ical).toContain("DTEND:20261207T091500");
  });
});

/* ------------------------- PULL : externe → Zatyshok ------------------------ */

describe("googleEventToEntry", () => {
  it("mappe un événement horaire via le parser temporel", () => {
    const patch = googleEventToEntry({
      summary: "Réunion",
      start: { dateTime: "2026-12-07T14:00:00+01:00", timeZone: "Europe/Paris" },
      end: { dateTime: "2026-12-07T15:00:00+01:00" },
    });
    expect(patch).toEqual({
      text: "Réunion",
      date: "2026-12-07",
      moment: "afternoon",
      category: "event",
      is_recurring: 0,
      recurrence_rule: null,
      all_day: 0,
      start_time: "14:00",
      end_time: "15:00",
    });
  });

  it("privilégie les propriétés étendues Zatyshok (round-trip exact)", () => {
    const patch = googleEventToEntry({
      summary: "Cours",
      start: { dateTime: "2026-12-07T09:00:00+01:00", timeZone: "Europe/Paris" },
      extendedProperties: { private: { zatyshokMoment: "night", zatyshokCategory: "goal" } },
    });
    expect(patch?.moment).toBe("night");
    expect(patch?.category).toBe("goal");
  });

  it("traite un all-day comme une date au moment matin par défaut", () => {
    const patch = googleEventToEntry({
      summary: "Journée",
      start: { date: "2026-12-07" },
      end: { date: "2026-12-08" },
    });
    expect(patch?.date).toBe("2026-12-07");
    expect(patch?.moment).toBe("morning");
    expect(patch?.all_day).toBe(1);
    expect(patch?.start_time).toBeNull();
    expect(patch?.end_time).toBeNull();
  });

  it("mappe une récurrence simple et ignore une récurrence complexe", () => {
    const simple = googleEventToEntry({
      summary: "Hebdo",
      start: { date: "2026-12-07" },
      recurrence: ["RRULE:FREQ=WEEKLY"],
    });
    expect(simple?.is_recurring).toBe(1);
    expect(simple?.recurrence_rule).toBe("weekly");

    const complex = googleEventToEntry({
      summary: "Complexe",
      start: { date: "2026-12-07" },
      recurrence: ["RRULE:FREQ=WEEKLY;BYDAY=MO"],
    });
    expect(complex).toBeNull();
  });

  it("fournit un titre par défaut et renvoie null sans date de début", () => {
    expect(googleEventToEntry({ summary: "  ", start: { date: "2026-12-07" } })?.text).toBe(
      "(sans titre)",
    );
    expect(googleEventToEntry({ summary: "X", start: {} })).toBeNull();
  });
});

/* ------------------------- Round-trip Apple (iCal) -------------------------- */

describe("entryToIcal → parseIcalEvent → icalToEntry (round-trip)", () => {
  it("restitue une entrée strictement identique (texte, date, moment, catégorie)", () => {
    const entry: ZEntry = {
      ...baseEntry,
      text: "Anniversaire !",
      date: "2026-12-25",
      moment: "night",
      category: "goal",
    };
    const parsed = parseIcalEvent(entryToIcal(entry, "zatyshok-42@zatyshok"));
    expect(parsed).not.toBeNull();
    const patch = icalToEntry(parsed!);
    expect(patch).toEqual({
      text: "Anniversaire !",
      date: "2026-12-25",
      moment: "night",
      category: "goal",
      is_recurring: 0,
      recurrence_rule: null,
      all_day: 0,
      start_time: "21:00",
      end_time: "22:00",
    });
  });

  it("conserve une heure réelle au round-trip", () => {
    const entry: ZEntry = {
      ...baseEntry,
      text: "Réveil",
      date: "2026-12-25",
      moment: "morning",
      start_time: "07:45",
      category: "event",
    };
    const parsed = parseIcalEvent(entryToIcal(entry, "zatyshok-42@zatyshok"));
    const patch = icalToEntry(parsed!);
    expect(patch?.start_time).toBe("07:45");
    expect(patch?.end_time).toBe("08:45");
    expect(patch?.moment).toBe("morning");
  });

  it("conserve une heure de fin explicite au round-trip", () => {
    const entry: ZEntry = {
      ...baseEntry,
      text: "Créneau précis",
      date: "2026-12-25",
      moment: "morning",
      start_time: "07:45",
      end_time: "09:15",
      category: "event",
    };
    const parsed = parseIcalEvent(entryToIcal(entry, "zatyshok-42@zatyshok"));
    const patch = icalToEntry(parsed!);
    expect(patch?.start_time).toBe("07:45");
    expect(patch?.end_time).toBe("09:15");
  });

  it("conserve un événement jour entier au round-trip", () => {
    const entry: ZEntry = {
      ...baseEntry,
      text: "Journée libre",
      date: "2026-12-25",
      all_day: 1,
      category: "event",
    };
    const ical = entryToIcal(entry, "zatyshok-42@zatyshok");
    expect(ical).toContain("DTSTART;VALUE=DATE:20261225");
    expect(ical).toContain("DTEND;VALUE=DATE:20261226");
    expect(ical).not.toContain("X-ZATYSHOK-MOMENT");

    const parsed = parseIcalEvent(ical);
    expect(parsed?.isAllDay).toBe(true);
    expect(icalToEntry(parsed!)?.all_day).toBe(1);
  });

  it("conserve la récurrence simple au round-trip", () => {
    const entry: ZEntry = { ...baseEntry, is_recurring: 1, recurrence_rule: "monthly" };
    const parsed = parseIcalEvent(entryToIcal(entry, "zatyshok-42@zatyshok"));
    expect(icalToEntry(parsed!)?.is_recurring).toBe(1);
    expect(icalToEntry(parsed!)?.recurrence_rule).toBe("monthly");
  });

  it("ignore un événement dont la récurrence est trop complexe", () => {
    const parsed = parseIcalEvent(`BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:x@y
DTSTART:20261207T090000
SUMMARY:Complexe
RRULE:FREQ=WEEKLY;INTERVAL=2
END:VEVENT
END:VCALENDAR`);
    expect(parsed).not.toBeNull();
    expect(icalToEntry(parsed!)).toBeNull();
  });

  it("ignore les instances détachées (RECURRENCE-ID)", () => {
    const parsed = parseIcalEvent(`BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:x@y
RECURRENCE-ID:20261207T090000
DTSTART:20261207T100000
SUMMARY:Instance
END:VEVENT
END:VCALENDAR`);
    expect(parsed).toBeNull();
  });

  it("expose le statut CANCELLED pour la suppression", () => {
    const parsed = parseIcalEvent(`BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:x@y
DTSTART:20261207T090000
SUMMARY:Annulé
STATUS:CANCELLED
END:VEVENT
END:VCALENDAR`);
    expect(parsed?.status).toBe("CANCELLED");
  });

  it("renvoie null sans bloc VEVENT", () => {
    expect(parseIcalEvent("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR")).toBeNull();
    expect(parseIcalEvent("")).toBeNull();
  });
});
