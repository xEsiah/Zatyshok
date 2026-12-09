import { Request, Response, Router } from "express";
import { clientKey } from "../lib/request.js";
import {
  createContactMessage,
  validateContactInput,
} from "../services/contact.js";

const router = Router();

const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_WINDOW = 5;

const recent = new Map<string, { count: number; resetAt: number }>();

const isRateLimited = (key: string): boolean => {
  const now = Date.now();
  const entry = recent.get(key);
  if (!entry || now > entry.resetAt) {
    recent.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_PER_WINDOW;
};

/** Formulaire public de contact : stocke le message pour l'administration. */
router.post("/contact", async (req: Request, res: Response) => {
  const key = clientKey(req);
  if (isRateLimited(key)) {
    return res.status(429).json({ error: "rate_limited" });
  }

  const result = validateContactInput(req.body);
  if (!result.ok) {
    // Honeypot : on répond comme pour un succès pour ne pas guider les robots.
    if (result.error === "spam") return res.json({ ok: true });
    return res.status(400).json({ error: result.error });
  }

  try {
    await createContactMessage(result.value, key);
    res.json({ ok: true });
  } catch (err) {
    console.error("[CONTACT ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

export default router;
