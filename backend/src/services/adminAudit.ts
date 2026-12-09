import db from "../config/db.js";

/** Journalise une action d'administration (best-effort : ne casse jamais la route). */
export const audit = async (
  actorId: number | null,
  action: string,
  targetId: number | null = null,
  detail: string | null = null,
): Promise<void> => {
  try {
    await db.execute(
      "INSERT INTO admin_audit (actor_id, action, target_id, detail) VALUES (?, ?, ?, ?)",
      [actorId, action, targetId, detail],
    );
  } catch (err) {
    console.error("[AUDIT ERROR]", err);
  }
};
