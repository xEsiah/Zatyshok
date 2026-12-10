import { Request, Response, Router } from "express";
import auth from "../middlewares/auth.js";
import db from "../config/db.js";
import {
  decryptAppleSecret,
  encryptAppleSecret,
  listAppleCalendars,
} from "../services/calendarSync/appleClient.js";
import {
  deduplicateEntriesForUser,
  disconnectApple,
  initialAppleSync,
  providerLastSync,
  pullAppleForUser,
  sweepForUser,
} from "../services/calendarSync/orchestrator.js";

const router = Router();

router.get("/status", auth, async (req: Request, res: Response) => {
  try {
    const [rows]: any = await db.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
    const user = rows[0];
    const lastSync = await providerLastSync(user.id, "apple");
    res.json({
      linked: Boolean(user.apple_username && user.apple_password_enc),
      username: user.apple_username ?? null,
      calendarName: user.apple_calendar_name ?? null,
      lastSync: lastSync ? new Date(lastSync).toISOString() : null,
      authError: Boolean(user.apple_auth_error),
    });
  } catch (err) {
    console.error("[APPLE STATUS]", err);
    res.status(500).json({ error: "Erreur statut Apple" });
  }
});

/**
 * Teste les credentials CalDAV (Apple ID + mot de passe spécifique d'app)
 * et les stocke chiffrés en AES-256-GCM.
 */
router.post("/connect", auth, async (req: Request, res: Response) => {
  const { username, password } = req.body as { username?: string; password?: string };
  if (!username || !password) {
    return res.status(400).json({ error: "Identifiants manquants" });
  }

  try {
    // Validation réelle des credentials contre iCloud avant stockage.
    await listAppleCalendars(username.trim(), password);

    await db.execute(
      "UPDATE users SET apple_username = ?, apple_password_enc = ?, apple_calendar_href = NULL, apple_calendar_name = NULL, apple_auth_error = 0 WHERE id = ?",
      [username.trim(), encryptAppleSecret(password), req.user.id],
    );
    res.json({ success: true });
  } catch (err: any) {
    console.error("[APPLE CONNECT]", err);
    const unauthorized = /401|unauthorized|invalid/i.test(String(err.message ?? err));
    // 400 (et non 401/403) : ces codes sont réservés côté client à l'expiration
    // de session, sinon un mot de passe iCloud invalide déconnecterait l'utilisateur.
    res.status(unauthorized ? 400 : 500).json({
      error: unauthorized
        ? "Identifiants iCloud invalides. Utilise un mot de passe spécifique d'app (appleid.apple.com)."
        : "Connexion iCloud impossible. Vérifie tes identifiants et ta connexion.",
    });
  }
});

router.get("/calendars", auth, async (req: Request, res: Response) => {
  try {
    const [rows]: any = await db.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
    const user = rows[0];
    if (!user.apple_username || !user.apple_password_enc) {
      return res.status(400).json({ error: "Apple non lié" });
    }
    const password = decryptAppleSecret(user.apple_password_enc);
    const calendars = await listAppleCalendars(user.apple_username, password);
    res.json(calendars.map((c) => ({ href: c.href, name: c.name })));
  } catch (err) {
    console.error("[APPLE CALENDARS]", err);
    res.status(500).json({ error: "Erreur liste calendriers iCloud" });
  }
});

router.post("/select-calendar", auth, async (req: Request, res: Response) => {
  const { href, name } = req.body as { href?: string; name?: string };
  if (!href) return res.status(400).json({ error: "href manquant" });

  try {
    const [rows]: any = await db.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
    const user = rows[0];
    if (!user.apple_username || !user.apple_password_enc) {
      return res.status(400).json({ error: "Apple non lié" });
    }

    await db.execute(
      "UPDATE users SET apple_calendar_href = ?, apple_calendar_name = ?, apple_linked_at = COALESCE(apple_linked_at, NOW()), apple_auth_error = 0 WHERE id = ?",
      [href, name ?? href, req.user.id],
    );

    try {
      await initialAppleSync(req.user.id);
      await deduplicateEntriesForUser(req.user.id).catch((e) =>
        console.error("[APPLE DEDUP]", e),
      );
    } catch (syncErr) {
      console.error("[APPLE INITIAL SYNC]", syncErr);
      return res.status(200).json({
        success: true,
        warning: "Calendrier sélectionné, mais la synchronisation initiale a échoué.",
      });
    }

    res.json({ success: true });
  } catch (err) {
    console.error("[APPLE SELECT]", err);
    res.status(500).json({ error: "Erreur sélection calendrier" });
  }
});

router.post("/disconnect", auth, async (req: Request, res: Response) => {
  try {
    await disconnectApple(req.user.id);
    res.json({ success: true });
  } catch (err) {
    console.error("[APPLE DISCONNECT]", err);
    res.status(500).json({ error: "Erreur déconnexion Apple" });
  }
});

router.post("/sync-now", auth, async (req: Request, res: Response) => {
  try {
    await pullAppleForUser(req.user.id);
    await sweepForUser(req.user.id);
    res.json({ success: true });
  } catch (err) {
    console.error("[APPLE SYNC NOW]", err);
    res.status(500).json({ error: "Erreur synchronisation Apple" });
  }
});

export default router;
