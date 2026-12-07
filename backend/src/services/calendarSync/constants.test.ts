import { describe, it, expect } from "vitest";
import {
  MOMENT_START_HOUR,
  SYNCED_CATEGORIES,
  isSyncedCategory,
  momentFromHour,
} from "./constants.js";

describe("momentFromHour (reconversion heure → moment)", () => {
  it("assigne les bornes de chaque fenêtre", () => {
    expect(momentFromHour(5)).toBe("morning");
    expect(momentFromHour(11)).toBe("morning");
    expect(momentFromHour(12)).toBe("afternoon");
    expect(momentFromHour(16)).toBe("afternoon");
    expect(momentFromHour(17)).toBe("evening");
    expect(momentFromHour(20)).toBe("evening");
    expect(momentFromHour(21)).toBe("night");
    expect(momentFromHour(0)).toBe("night");
    expect(momentFromHour(4)).toBe("night");
  });
});

describe("MOMENT_START_HOUR (moment → heure de début)", () => {
  it("définit les heures canoniques poussées", () => {
    expect(MOMENT_START_HOUR.morning).toBe(9);
    expect(MOMENT_START_HOUR.afternoon).toBe(14);
    expect(MOMENT_START_HOUR.evening).toBe(19);
    expect(MOMENT_START_HOUR.night).toBe(21);
  });
});

describe("isSyncedCategory (périmètre de synchro)", () => {
  it("accepte uniquement event et goal", () => {
    expect(isSyncedCategory("event")).toBe(true);
    expect(isSyncedCategory("goal")).toBe(true);
    expect(isSyncedCategory("note")).toBe(false);
    expect(isSyncedCategory(undefined)).toBe(false);
    expect(isSyncedCategory(null)).toBe(false);
    expect(isSyncedCategory("EVENT")).toBe(false);
  });

  it("expose la liste des catégories synchronisées", () => {
    expect(SYNCED_CATEGORIES).toEqual(["event", "goal"]);
  });
});
