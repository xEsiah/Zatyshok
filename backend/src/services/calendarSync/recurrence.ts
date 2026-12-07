/** Mapping récurrence Zatyshok ↔ RRULE (FREQ simples uniquement en v1). */

const RULE_TO_RRULE: Record<string, string> = {
  daily: "FREQ=DAILY",
  weekly: "FREQ=WEEKLY",
  monthly: "FREQ=MONTHLY",
  yearly: "FREQ=YEARLY",
};

const RRULE_TO_RULE: Record<string, string> = {
  DAILY: "daily",
  WEEKLY: "weekly",
  MONTHLY: "monthly",
  YEARLY: "yearly",
};

/** Zatyshok → RRULE, ou null si la règle n'est pas mappable. */
export const ruleToRRULE = (rule: string | null | undefined): string | null => {
  if (!rule) return null;
  return RULE_TO_RRULE[rule] ?? null;
};

/**
 * RRULE → règle Zatyshok. Renvoie null si la récurrence est absente ou trop
 * complexe (INTERVAL, COUNT, UNTIL, BYDAY, etc.) — ces événements sont alors
 * ignorés par la synchro (limitation documentée).
 */
export const rruleToRule = (rrule: string | null | undefined): string | null => {
  if (!rrule) return null;
  const cleaned = rrule.trim().toUpperCase().replace(/;$/, "");
  const m = /^FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)$/.exec(cleaned);
  if (!m) return null;
  return RRULE_TO_RULE[m[1]] ?? null;
};
