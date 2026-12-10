import { Request, Response, Router } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import auth from "../middlewares/auth.js";
import db from "../config/db.js";
import { sendApprovalEmail } from "./auth.js";
import {
  buildGoogleAuthUrl,
  exchangeCodeForTokens,
  getGoogleIdProfile,
  googleListCalendars,
} from "../services/calendarSync/googleClient.js";
import {
  deduplicateEntriesForUser,
  disconnectGoogle,
  initialGoogleSync,
  providerLastSync,
  pullGoogleForUser,
  sweepForUser,
} from "../services/calendarSync/orchestrator.js";

const router = Router();

const callbackHtml = (title: string, message: string, deepLink: string): string => `
  <!DOCTYPE html>
  <html lang="fr">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Zatyshok</title>
    <link rel="icon" type="image/png" href="/uploads/icon.png">
    <style>
      body { font-family: 'Segoe UI', system-ui, sans-serif; background-color: #faf7f2; color: #4e342e; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
      .card { background: white; padding: 40px; border-radius: 24px; box-shadow: 0 10px 30px rgba(0,0,0,0.05); text-align: center; max-width: 450px; }
      h1 { color: #8d7d77; margin-bottom: 10px; }
      p { opacity: 0.8; line-height: 1.6; }
      .btn { background: #8d7d77; color: white; text-decoration: none; padding: 12px 24px; border-radius: 12px; font-weight: bold; display: inline-block; margin-top: 20px; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${title}</h1>
      <p>${message}</p>
      <a href="${deepLink}" class="btn">Ouvrir Zatyshok</a>
    </div>
    <script>window.location.href = "${deepLink}";</script>
  </body>
  </html>
`;

/** Génère un username unique à partir du nom/email Google. */
const uniqueUsername = async (base: string): Promise<string> => {
  const cleaned = base
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]+/g, "")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 50) || "user";
  let candidate = cleaned;
  let i = 2;
  while (true) {
    const [rows]: any = await db.query("SELECT id FROM users WHERE username = ?", [
      candidate,
    ]);
    if (!rows.length) return candidate;
    candidate = `${cleaned}-${i}`;
    i++;
  }
};

/** Démarre le flux Google "connexion / inscription" (depuis l'écran de login). */
router.get("/login", async (_req: Request, res: Response) => {
  try {
    const state = crypto.randomBytes(16).toString("hex");
    await db.execute(
      "INSERT INTO oauth_states (state, purpose, expires_at) VALUES (?, 'login', DATE_ADD(NOW(), INTERVAL 10 MINUTE))",
      [state],
    );
    res.redirect(buildGoogleAuthUrl(state));
  } catch (err) {
    console.error("[GOOGLE LOGIN]", err);
    res.status(500).send("Erreur lors de l'initialisation de la connexion Google.");
  }
});

/** Démarre le flux Google "lier le calendrier" (utilisateur déjà connecté). */
router.get("/link", auth, async (req: Request, res: Response) => {
  try {
    const state = crypto.randomBytes(16).toString("hex");
    await db.execute(
      "INSERT INTO oauth_states (state, purpose, user_id, expires_at) VALUES (?, 'calendar', ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))",
      [state, req.user.id],
    );
    res.redirect(buildGoogleAuthUrl(state));
  } catch (err) {
    console.error("[GOOGLE LINK]", err);
    res.status(500).send("Erreur lors de l'initialisation du lien Google.");
  }
});

const trackLogin = async (userId: number, req: Request): Promise<void> => {
  try {
    await db.execute("UPDATE users SET last_login_at = NOW() WHERE id = ?", [userId]);
    const loginIp =
      (req.headers["cf-connecting-ip"] as string) ||
      req.socket.remoteAddress ||
      null;
    await db.execute("INSERT INTO login_events (user_id, ip, app_version) VALUES (?, ?, ?)", [
      userId,
      loginIp,
      (req.headers["x-app-version"] as string) || null,
    ]);
  } catch (err) {
    console.error("[GOOGLE LOGIN TRACKING]", err);
  }
};

router.get("/callback", async (req: Request, res: Response) => {
  const { error, code, state } = req.query as {
    error?: string;
    code?: string;
    state?: string;
  };

  if (error) {
    return res
      .status(400)
      .send(
        callbackHtml(
          "Connexion Google refusée",
          `Google a renvoyé une erreur : ${error}. Tu peux fermer cette page.`,
          "zatyshok://",
        ),
      );
  }
  if (!code || !state) {
    return res
      .status(400)
      .send(callbackHtml("Erreur", "Code d'autorisation manquant.", "zatyshok://"));
  }

  try {
    const [states]: any = await db.query(
      "SELECT * FROM oauth_states WHERE state = ? AND expires_at > NOW()",
      [state],
    );
    if (!states.length) {
      return res
        .status(403)
        .send(
          callbackHtml(
            "Lien expiré",
            "Cette demande de connexion a expiré. Recommence depuis l'application.",
            "zatyshok://",
          ),
        );
    }
    const flow = states[0];
    await db.execute("DELETE FROM oauth_states WHERE state = ?", [state]);

    const tokens = await exchangeCodeForTokens(code as string);
    if (!tokens.id_token) {
      return res
        .status(400)
        .send(
          callbackHtml(
            "Erreur",
            "Le jeton d'identité Google est absent (scope openid requis).",
            "zatyshok://",
          ),
        );
    }
    const profile = await getGoogleIdProfile(tokens.id_token);

    /* --- Flux "lier le calendrier" : utilisateur déjà connecté --- */
    if (flow.purpose === "calendar") {
      await db.execute(
        "UPDATE users SET google_sub = ?, google_access_token = ?, google_refresh_token = ? WHERE id = ?",
        [profile.sub, tokens.access_token, tokens.refresh_token ?? null, flow.user_id],
      );
      return res.send(
        callbackHtml(
          "Google Calendar lié !",
          "Retourne sur Zatyshok et choisis ton calendrier dans ton profil.",
          "zatyshok://google-auth-success",
        ),
      );
    }

    /* --- Flux "connexion / inscription" --- */
    const emailVerified = profile.email_verified !== "false";

    let [users]: any = await db.query("SELECT * FROM users WHERE google_sub = ?", [
      profile.sub,
    ]);
    if (!users.length && emailVerified && profile.email) {
      [users] = await db.query("SELECT * FROM users WHERE email = ?", [profile.email]);
    }

    let user: any;
    if (users.length) {
      user = users[0];
      if (!user.google_sub) {
        // Liaison par email vérifié : jamais de compte en double.
        await db.execute(
          "UPDATE users SET google_sub = ?, google_access_token = ?, google_refresh_token = ? WHERE id = ?",
          [profile.sub, tokens.access_token, tokens.refresh_token ?? null, user.id],
        );
      } else {
        await db.execute(
          "UPDATE users SET google_access_token = ?, google_refresh_token = ? WHERE id = ?",
          [tokens.access_token, tokens.refresh_token ?? null, user.id],
        );
      }
    } else {
      const username = await uniqueUsername(
        (profile.name ?? profile.email ?? "user").split("@")[0].split(" ")[0],
      );
      const approvalToken = crypto.randomBytes(32).toString("hex");
      const [r]: any = await db.execute(
        "INSERT INTO users (username, email, password, isApproved, role, approval_token, profile_picture, google_sub, google_access_token, google_refresh_token) VALUES (?, ?, NULL, 0, 'default', ?, 'uploads/icon.png', ?, ?, ?)",
        [
          username,
          emailVerified ? profile.email ?? null : null,
          approvalToken,
          profile.sub,
          tokens.access_token,
          tokens.refresh_token ?? null,
        ],
      );
      user = {
        id: r.insertId,
        username,
        email: profile.email ?? null,
        role: "default",
        profile_picture: "uploads/icon.png",
        isApproved: 0,
        google_sub: profile.sub,
      };
      if (profile.email) {
        await sendApprovalEmail(username, profile.email, approvalToken, true).catch(
          (mailErr) => console.error("[GOOGLE APPROVAL MAIL]", mailErr),
        );
      }
    }

    if (user.isApproved !== 1) {
      return res.send(
        callbackHtml(
          "Compte créé !",
          "Ton compte doit encore être approuvé par un administrateur. Tu recevras un email de validation.",
          "zatyshok://auth?pending=1",
        ),
      );
    }

    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET as string, {
      expiresIn: "30d",
    });
    await trackLogin(user.id, req);

    const deepLink = new URL("zatyshok://auth");
    deepLink.searchParams.set("token", token);
    deepLink.searchParams.set("userId", String(user.id));
    deepLink.searchParams.set("username", user.username);
    deepLink.searchParams.set("role", user.role || "default");
    deepLink.searchParams.set("profilePicture", user.profile_picture || "");

    return res.send(
      callbackHtml(
        "Connexion réussie !",
        "Tu peux retourner sur Zatyshok, tu es connecté.",
        deepLink.toString(),
      ),
    );
  } catch (err) {
    console.error("[GOOGLE CALLBACK]", err);
    res
      .status(500)
      .send(callbackHtml("Erreur", "Une erreur est survenue pendant la connexion.", "zatyshok://"));
  }
});

router.get("/status", auth, async (req: Request, res: Response) => {
  try {
    const [rows]: any = await db.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
    const user = rows[0];
    const lastSync = await providerLastSync(user.id, "google");
    const channelExpiry = user.google_channel_expiry
      ? new Date(user.google_channel_expiry).getTime()
      : 0;
    res.json({
      linked: Boolean(user.google_sub && user.google_refresh_token),
      email: user.email ?? null,
      calendarId: user.google_calendar_id ?? null,
      calendarName: user.google_calendar_name ?? null,
      lastSync: lastSync ? new Date(lastSync).toISOString() : null,
      channelActive: channelExpiry > Date.now(),
      authError: Boolean(user.google_auth_error),
    });
  } catch (err) {
    console.error("[GOOGLE STATUS]", err);
    res.status(500).json({ error: "Erreur statut Google" });
  }
});

router.get("/calendars", auth, async (req: Request, res: Response) => {
  try {
    const [rows]: any = await db.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
    const user = rows[0];
    if (!user.google_refresh_token) {
      return res.status(400).json({ error: "Google non lié" });
    }
    const calendars = await googleListCalendars(user);
    res.json(
      calendars
        .filter((c: any) => c.accessRole !== "reader")
        .map((c: any) => ({
          id: c.id,
          name: c.summaryOverride || c.summary || c.id,
          primary: Boolean(c.primary),
        })),
    );
  } catch (err) {
    console.error("[GOOGLE CALENDARS]", err);
    res.status(500).json({ error: "Erreur liste calendriers" });
  }
});

router.post("/select-calendar", auth, async (req: Request, res: Response) => {
  const { calendarId, name } = req.body as { calendarId?: string; name?: string };
  if (!calendarId) return res.status(400).json({ error: "calendarId manquant" });

  try {
    const [rows]: any = await db.query("SELECT * FROM users WHERE id = ?", [req.user.id]);
    const user = rows[0];
    if (!user.google_refresh_token) {
      return res.status(400).json({ error: "Google non lié" });
    }

    const firstLink = !user.google_linked_at;
    await db.execute(
      "UPDATE users SET google_calendar_id = ?, google_calendar_name = ?, google_sync_token = NULL, google_linked_at = COALESCE(google_linked_at, NOW()), google_auth_error = 0 WHERE id = ?",
      [calendarId, name ?? calendarId, req.user.id],
    );

    try {
      await initialGoogleSync(req.user.id);
      // Nettoie immédiatement les doublons résiduels d'une reconnexion.
      await deduplicateEntriesForUser(req.user.id).catch((e) =>
        console.error("[GOOGLE DEDUP]", e),
      );
    } catch (syncErr) {
      console.error("[GOOGLE INITIAL SYNC]", syncErr);
      return res.status(200).json({
        success: true,
        warning: "Calendrier sélectionné, mais la synchronisation initiale a échoué.",
      });
    }

    res.json({ success: true, firstLink });
  } catch (err) {
    console.error("[GOOGLE SELECT]", err);
    res.status(500).json({ error: "Erreur sélection calendrier" });
  }
});

router.post("/disconnect", auth, async (req: Request, res: Response) => {
  try {
    await disconnectGoogle(req.user.id);
    res.json({ success: true });
  } catch (err) {
    console.error("[GOOGLE DISCONNECT]", err);
    res.status(500).json({ error: "Erreur déconnexion Google" });
  }
});

router.post("/sync-now", auth, async (req: Request, res: Response) => {
  try {
    await pullGoogleForUser(req.user.id);
    await sweepForUser(req.user.id);
    res.json({ success: true });
  } catch (err) {
    console.error("[GOOGLE SYNC NOW]", err);
    res.status(500).json({ error: "Erreur synchronisation Google" });
  }
});

/**
 * Webhook push Google Calendar. Endpoint public (Google ne peut pas envoyer
 * nos en-têtes applicatifs) : l'identité est validée par le channel id.
 */
router.post("/notifications", async (req: Request, res: Response) => {
  const channelId = req.headers["x-goog-channel-id"] as string;
  const resourceState = req.headers["x-goog-resource-state"] as string;

  if (!channelId) return res.status(400).end();
  res.sendStatus(200); // on acquitte immédiatement

  try {
    const [users]: any = await db.query(
      "SELECT id FROM users WHERE google_channel_id = ?",
      [channelId],
    );
    if (!users.length) return;
    console.log(`[SYNC] Notification Google (${resourceState ?? "?"}) user ${users[0].id}`);
    void pullGoogleForUser(users[0].id).catch((err) =>
      console.error("[SYNC] pull après notification:", err),
    );
  } catch (err) {
    console.error("[GOOGLE NOTIFICATIONS]", err);
  }
});

export default router;
