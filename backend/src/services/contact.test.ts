import { describe, expect, it } from "vitest";
import { validateContactInput } from "./contact.js";

const valid = {
  name: "Théo",
  email: "theo@example.com",
  subject: "Bonjour",
  message: "J'adore l'application, bravo pour le travail.",
};

describe("contact validation", () => {
  it("accepts a valid message and trims fields", () => {
    const result = validateContactInput({
      ...valid,
      name: "  Théo  ",
      subject: "  ",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.name).toBe("Théo");
      expect(result.value.subject).toBeNull();
      expect(result.value.email).toBe("theo@example.com");
    }
  });

  it("rejects missing fields", () => {
    expect(validateContactInput({ ...valid, message: "" })).toEqual({
      ok: false,
      error: "missing",
    });
    expect(validateContactInput(null)).toEqual({ ok: false, error: "missing" });
  });

  it("rejects invalid and oversized emails", () => {
    expect(validateContactInput({ ...valid, email: "nope" })).toEqual({
      ok: false,
      error: "invalid_email",
    });
    expect(validateContactInput({ ...valid, email: `${"a".repeat(160)}@x.fr` })).toEqual({
      ok: false,
      error: "too_long",
    });
  });

  it("rejects too-short and too-long payloads", () => {
    expect(validateContactInput({ ...valid, name: "T" })).toEqual({
      ok: false,
      error: "too_short",
    });
    expect(validateContactInput({ ...valid, message: "court" })).toEqual({
      ok: false,
      error: "too_short",
    });
    expect(validateContactInput({ ...valid, message: "a".repeat(4001) })).toEqual({
      ok: false,
      error: "too_long",
    });
  });

  it("silently drops honeypot submissions", () => {
    expect(validateContactInput({ ...valid, website: "https://spam.example" })).toEqual({
      ok: false,
      error: "spam",
    });
  });
});
