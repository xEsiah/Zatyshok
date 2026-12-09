import { describe, expect, it } from "vitest";
import {
  normalizeSecurityAnswer,
  pickSecurityQuestions,
  questionByKey,
  SECURITY_QUESTIONS,
} from "./adminSecurity.js";

describe("admin security questions", () => {
  it("exposes a pool of 10 unique questions", () => {
    expect(SECURITY_QUESTIONS).toHaveLength(10);
    expect(new Set(SECURITY_QUESTIONS.map((q) => q.key)).size).toBe(10);
    for (const q of SECURITY_QUESTIONS) {
      expect(q.fr.length).toBeGreaterThan(0);
      expect(q.en.length).toBeGreaterThan(0);
    }
  });

  it("normalizes answers (trim, lower-case, collapse spaces)", () => {
    expect(normalizeSecurityAnswer("  Mon  Chat\tNoir  ")).toBe("mon chat noir");
    expect(normalizeSecurityAnswer("PARIS")).toBe("paris");
    expect(normalizeSecurityAnswer("")).toBe("");
  });

  it("picks two distinct questions at random", () => {
    const picked = pickSecurityQuestions(2);
    expect(picked).toHaveLength(2);
    expect(picked[0].key).not.toBe(picked[1].key);
    expect(SECURITY_QUESTIONS.map((q) => q.key)).toContain(picked[0].key);
    expect(SECURITY_QUESTIONS.map((q) => q.key)).toContain(picked[1].key);
  });

  it("resolves a question by key", () => {
    const q = questionByKey(SECURITY_QUESTIONS[0].key);
    expect(q?.key).toBe(SECURITY_QUESTIONS[0].key);
    expect(questionByKey("unknown")).toBeUndefined();
  });
});
