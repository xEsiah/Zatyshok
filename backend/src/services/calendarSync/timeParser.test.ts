import { describe, it, expect } from "vitest";
import {
  addDays,
  dateTimeToDateAndMoment,
  isTodayOrFuture,
  isValidMoment,
  momentToDateTimeRange,
  parseIcalDateTime,
  toDateString,
} from "./timeParser.js";

describe("momentToDateTimeRange (Zatyshok → événement horaire)", () => {
  it("produit un créneau d'une heure dans le fuseau de l'app", () => {
    const range = momentToDateTimeRange("2026-12-07", "morning");
    expect(range).toEqual({
      dateTime: "2026-12-07T09:00:00",
      endDateTime: "2026-12-07T10:00:00",
      timeZone: "Europe/Paris",
    });
  });

  it("gère les heures sans zéro initial", () => {
    expect(momentToDateTimeRange("2026-12-07", "afternoon").dateTime).toBe(
      "2026-12-07T14:00:00",
    );
    expect(momentToDateTimeRange("2026-12-07", "night").endDateTime).toBe(
      "2026-12-07T22:00:00",
    );
  });

  it("accepte un objet Date renvoyé par mysql2 (non-régression)", () => {
    const range = momentToDateTimeRange(new Date(2026, 2, 21), "afternoon");
    expect(range.dateTime).toBe("2026-03-21T14:00:00");
    expect(range.endDateTime).toBe("2026-03-21T15:00:00");
  });
});

describe("toDateString (normalisation des dates)", () => {
  it("convertit un objet Date en YYYY-MM-DD", () => {
    expect(toDateString(new Date(2026, 2, 21))).toBe("2026-03-21");
  });

  it("conserve et tronque une chaîne ISO", () => {
    expect(toDateString("2026-03-21")).toBe("2026-03-21");
    expect(toDateString("2026-03-21T09:00:00.000Z")).toBe("2026-03-21");
  });

  it("renvoie une chaîne vide pour les valeurs invalides", () => {
    expect(toDateString(null)).toBe("");
    expect(toDateString(undefined)).toBe("");
    expect(toDateString("pas-une-date")).toBe("");
  });
});

describe("addDays", () => {
  it("ajoute des jours en passant les frontières de mois", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("dateTimeToDateAndMoment (événement externe → Zatyshok)", () => {
  it("convertit une heure naïve (fuseau de l'app par défaut)", () => {
    expect(dateTimeToDateAndMoment("2026-12-07T14:30:00")).toEqual({
      date: "2026-12-07",
      moment: "afternoon",
    });
    expect(dateTimeToDateAndMoment("2026-12-07T21:00:00")).toEqual({
      date: "2026-12-07",
      moment: "night",
    });
  });

  it("convertit une heure UTC vers le fuseau de l'app (hiver)", () => {
    // 08:00 UTC = 09:00 Europe/Paris en décembre → morning
    expect(dateTimeToDateAndMoment("2026-12-07T08:00:00Z")).toEqual({
      date: "2026-12-07",
      moment: "morning",
    });
  });

  it("gère un événement UTC tardif qui change de jour localement", () => {
    // 23:30 UTC = 00:30 Europe/Paris le lendemain → night
    expect(dateTimeToDateAndMoment("2026-12-07T23:30:00Z")).toEqual({
      date: "2026-12-08",
      moment: "night",
    });
  });

  it("accepte un décalage explicite (+02:00, heure d'été)", () => {
    // 07:30 +02:00 = 05:30 UTC = 06:30 Europe/Paris en juillet → morning
    expect(dateTimeToDateAndMoment("2026-07-15T07:30:00+02:00")).toEqual({
      date: "2026-07-15",
      moment: "morning",
    });
  });

  it("renvoie null pour les entrées invalides", () => {
    expect(dateTimeToDateAndMoment(null)).toBeNull();
    expect(dateTimeToDateAndMoment(undefined)).toBeNull();
    expect(dateTimeToDateAndMoment("pas-une-date")).toBeNull();
  });
});

describe("parseIcalDateTime (DTSTART/DTEND iCal)", () => {
  it("traite les dates all-day (date seule)", () => {
    expect(parseIcalDateTime("20261207")).toEqual({
      date: "2026-12-07",
      moment: "morning",
    });
  });

  it("traite les heures flottantes", () => {
    expect(parseIcalDateTime("20261207T210000")).toEqual({
      date: "2026-12-07",
      moment: "night",
    });
  });

  it("traite les heures UTC", () => {
    expect(parseIcalDateTime("20261207T200000Z")).toEqual({
      date: "2026-12-07",
      moment: "night", // 21:00 Europe/Paris
    });
  });

  it("renvoie null pour une valeur invalide", () => {
    expect(parseIcalDateTime(null)).toBeNull();
    expect(parseIcalDateTime("20261399")).toBeNull();
  });
});

describe("helpers", () => {
  it("isValidMoment valide les quatre moments", () => {
    expect(isValidMoment("morning")).toBe(true);
    expect(isValidMoment("night")).toBe(true);
    expect(isValidMoment("midi")).toBe(false);
    expect(isValidMoment(null)).toBe(false);
  });

  it("isTodayOrFuture compare des dates ISO", () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(isTodayOrFuture(today)).toBe(true);
    expect(isTodayOrFuture("2000-01-01")).toBe(false);
  });
});
