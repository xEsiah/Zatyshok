import { describe, it, expect, beforeAll } from "vitest";
import {
  buildIcalEvent,
  decryptAppleSecret,
  encryptAppleSecret,
  escapeIcalText,
  parseIcalEvent,
  unescapeIcalText,
  unfoldIcal,
} from "./appleClient.js";

beforeAll(() => {
  process.env.APPLE_ENC_KEY = "test-encryption-key";
});

describe("chiffrement des credentials Apple", () => {
  it("fait un round-trip exact", () => {
    const secret = "abcd-efgh-ijkl-mnop";
    expect(decryptAppleSecret(encryptAppleSecret(secret))).toBe(secret);
  });

  it("produit un chiffré différent à chaque appel (IV aléatoire)", () => {
    const secret = "abcd-efgh-ijkl-mnop";
    const a = encryptAppleSecret(secret);
    const b = encryptAppleSecret(secret);
    expect(a).not.toBe(b);
    expect(decryptAppleSecret(a)).toBe(secret);
    expect(decryptAppleSecret(b)).toBe(secret);
  });

  it("échoue sur un blob corrompu ou altéré", () => {
    expect(() => decryptAppleSecret("pas-un-blob")).toThrow();
    const blob = encryptAppleSecret("abcd-efgh-ijkl-mnop").split(".");
    blob[2] = Buffer.from("altéré").toString("base64");
    expect(() => decryptAppleSecret(blob.join("."))).toThrow();
  });
});

describe("échappement iCal", () => {
  it("échappe et restitue les caractères spéciaux", () => {
    const original = "Note ; avec, virgule \\ backslash\net retour";
    expect(unescapeIcalText(escapeIcalText(original))).toBe(original);
    expect(escapeIcalText("a;b")).toBe("a\\;b");
    expect(escapeIcalText("a,b")).toBe("a\\,b");
  });

  it("déplie les lignes longues (folding RFC 5545)", () => {
    expect(unfoldIcal("SUMMARY:Un titre tr\r\n ès long")).toBe("SUMMARY:Un titre très long");
  });
});

describe("buildIcalEvent", () => {
  it("produit un VEVENT complet et échappé", () => {
    const ical = buildIcalEvent({
      uid: "zatyshok-1@zatyshok",
      summary: "Rdv ; dentiste",
      dtstart: "20261207T090000",
      dtend: "20261207T100000",
      moment: "morning",
      category: "event",
    });
    expect(ical).toContain("BEGIN:VCALENDAR");
    expect(ical).toContain("PRODID:-//Zatyshok//Calendar Sync//FR");
    expect(ical).toContain("UID:zatyshok-1@zatyshok");
    expect(ical).toContain("DTSTART:20261207T090000");
    expect(ical).toContain("DTEND:20261207T100000");
    expect(ical).toContain("SUMMARY:Rdv \\; dentiste");
    expect(ical).toContain("X-ZATYSHOK-MOMENT:morning");
    expect(ical).toContain("X-ZATYSHOK-CATEGORY:event");
    expect(ical).not.toContain("RRULE:");
    expect(ical.endsWith("\r\n")).toBe(true);
  });

  it("ajoute la RRULE uniquement si fournie", () => {
    expect(
      buildIcalEvent({
        uid: "u",
        summary: "s",
        dtstart: "20261207T090000",
        dtend: "20261207T100000",
        rrule: "FREQ=DAILY",
      }),
    ).toContain("RRULE:FREQ=DAILY");
  });
});

describe("parseIcalEvent", () => {
  it("extrait uid, résumé, dtstart (avec TZID) et X-props", () => {
    const parsed = parseIcalEvent(`BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:event-7@icloud
DTSTART;TZID=Europe/Paris:20261207T140000
DTEND;TZID=Europe/Paris:20261207T150000
SUMMARY:Réunion équipe
X-ZATYSHOK-MOMENT:afternoon
X-ZATYSHOK-CATEGORY:goal
END:VEVENT
END:VCALENDAR`);
    expect(parsed).toMatchObject({
      uid: "event-7@icloud",
      summary: "Réunion équipe",
      dtstartValue: "20261207T140000",
      dtstartTzid: "Europe/Paris",
      dtendValue: "20261207T150000",
      rrule: null,
      status: null,
      zatyshokMoment: "afternoon",
      zatyshokCategory: "goal",
    });
  });

  it("lit les lignes repliées (folding) avant parsing", () => {
    const parsed = parseIcalEvent(
      "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:x@y\r\nDTSTART:20261207T090000\r\nSUMMARY:Un titre très long qui\r\n  est replié\r\nEND:VEVENT\r\nEND:VCALENDAR",
    );
    expect(parsed?.summary).toBe("Un titre très long qui est replié");
  });

  it("renvoie null si la section ne contient pas de VEVENT", () => {
    expect(parseIcalEvent("BEGIN:VCALENDAR\nVERSION:2.0\nEND:VCALENDAR")).toBeNull();
  });
});
