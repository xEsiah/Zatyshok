import { describe, it, expect } from "vitest";
import { rruleToRule, ruleToRRULE } from "./recurrence.js";

describe("ruleToRRULE (Zatyshok → RRULE)", () => {
  it("mappe les quatre règles simples", () => {
    expect(ruleToRRULE("daily")).toBe("FREQ=DAILY");
    expect(ruleToRRULE("weekly")).toBe("FREQ=WEEKLY");
    expect(ruleToRRULE("monthly")).toBe("FREQ=MONTHLY");
    expect(ruleToRRULE("yearly")).toBe("FREQ=YEARLY");
  });

  it("renvoie null pour une règle absente ou inconnue", () => {
    expect(ruleToRRULE(null)).toBeNull();
    expect(ruleToRRULE(undefined)).toBeNull();
    expect(ruleToRRULE("biweekly")).toBeNull();
  });
});

describe("rruleToRule (RRULE → Zatyshok)", () => {
  it("accepte les FREQ simples, insensible à la casse et au ; final", () => {
    expect(rruleToRule("FREQ=DAILY")).toBe("daily");
    expect(rruleToRule("freq=weekly;")).toBe("weekly");
    expect(rruleToRule("FREQ=MONTHLY")).toBe("monthly");
    expect(rruleToRule("FREQ=YEARLY")).toBe("yearly");
  });

  it("rejette les récurrences complexes (protège l'intégrité des mappings)", () => {
    expect(rruleToRule("FREQ=DAILY;INTERVAL=2")).toBeNull();
    expect(rruleToRule("FREQ=WEEKLY;BYDAY=MO,WE")).toBeNull();
    expect(rruleToRule("FREQ=MONTHLY;COUNT=10")).toBeNull();
    expect(rruleToRule("FREQ=YEARLY;UNTIL=20300101T000000Z")).toBeNull();
  });

  it("renvoie null pour une RRULE absente ou invalide", () => {
    expect(rruleToRule(null)).toBeNull();
    expect(rruleToRule(undefined)).toBeNull();
    expect(rruleToRule("RANDOM=1")).toBeNull();
  });
});
