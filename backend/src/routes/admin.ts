import { Request, Response, Router } from "express";
import bcrypt from "bcrypt";
import db from "../config/db.js";
import { fetchLatestGitHubRelease, getLatestReleaseInfo } from "../services/releaseService.js";
import {
  buildAdminSessionToken,
  buildPendingSecurityToken,
  getStoredQuestionKeys,
  pickRandomKeys,
  questionByKey,
  requireActiveAdmin,
  saveSecurityAnswers,
  SECURITY_QUESTIONS,
  verifySecurityAnswers,
} from "../services/adminSecurity.js";
import { audit } from "../services/adminAudit.js";
import {
  deleteContactMessage,
  getContactCounts,
  listContactMessages,
  markAllContactRead,
  markContactRead,
} from "../services/contact.js";
import {
  clearAdminCookie,
  clearLoginFailures,
  clearPending2faCookie,
  clientKey,
  getAdminUser,
  getPendingSecurity,
  isLoginBlocked,
  recordLoginFailure,
  requireAdmin,
  setAdminCookie,
  setPending2faCookie,
} from "../middlewares/admin.js";
import { renderDashboardHtml, renderLoginHtml } from "../pages/admin.js";

const router = Router();

const parseId = (raw: string | string[]): number | null => {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const id = Number.parseInt(value, 10);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const getVersionBase = (v: string): string =>
  v.replace(/^v/, "").split(".").slice(0, 2).join(".");

const getOverview = async (actorId: number) => {
  const [[counts]]: any = await db.query(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(isApproved = 1), 0) AS approved,
            COALESCE(SUM(isApproved = 0), 0) AS pending,
            COALESCE(SUM(is_admin = 1), 0) AS admins,
            COALESCE(SUM(last_seen_at >= NOW() - INTERVAL 7 DAY), 0) AS active7d,
            COALESCE(SUM(last_seen_at >= NOW() - INTERVAL 30 DAY), 0) AS active30d
     FROM users`,
  );

  const [versionRows]: any = await db.query(
    "SELECT app_version AS version, COUNT(*) AS count FROM users GROUP BY app_version ORDER BY count DESC",
  );

  const [[updateCounts]]: any = await db.query(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(created_at >= NOW() - INTERVAL 7 DAY), 0) AS last7d
     FROM app_updates`,
  );

  const [[loginCounts]]: any = await db.query(
    `SELECT COALESCE(SUM(created_at >= NOW() - INTERVAL 7 DAY), 0) AS last7d
     FROM login_events`,
  );

  const release = await getLatestReleaseInfo();

  const [settingRows]: any = await db.query(
    "SELECT setting_value FROM system_settings WHERE setting_key = 'last_notified_version'",
  );
  const notifiedVersion = settingRows[0]?.setting_value || null;

  const [loginSeriesRows]: any = await db.query(
    `SELECT DATE(created_at) AS day, COUNT(*) AS count
     FROM login_events
     WHERE created_at >= NOW() - INTERVAL 14 DAY
     GROUP BY DATE(created_at)
     ORDER BY day ASC`,
  );
  const [updateSeriesRows]: any = await db.query(
    `SELECT DATE(created_at) AS day, COUNT(*) AS count
     FROM app_updates
     WHERE created_at >= NOW() - INTERVAL 14 DAY
     GROUP BY DATE(created_at)
     ORDER BY day ASC`,
  );
  const [auditActionRows]: any = await db.query(
    `SELECT action, COUNT(*) AS count
     FROM admin_audit
     GROUP BY action
     ORDER BY count DESC, action ASC
     LIMIT 12`,
  );
  const fmtDay = (value: unknown): string => {
    const d = value instanceof Date ? value : new Date(String(value).replace(" ", "T"));
    return Number.isNaN(d.getTime()) ? String(value) : d.toISOString().slice(0, 10);
  };

  const tableNames = [
    "users",
    "calendar_entries",
    "mood_entries",
    "transactions",
    "budget_categories",
    "login_events",
    "app_updates",
    "admin_audit",
    "contact_messages",
  ];
  const tables: { name: string; count: number }[] = [];
  for (const name of tableNames) {
    const [rows]: any = await db.query(`SELECT COUNT(*) AS count FROM \`${name}\``);
    tables.push({ name, count: Number(rows[0].count) });
  }

  const [sizeRows]: any = await db.query(
    `SELECT COALESCE(SUM(data_length + index_length), 0) AS bytes
     FROM information_schema.tables
     WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'`,
  );

  const contacts = await getContactCounts();

  let adoption: { base: string | null; onLatest: number; pct: number } = {
    base: null,
    onLatest: 0,
    pct: 0,
  };
  if (release?.version) {
    const base = getVersionBase(release.version);
    const onLatest = versionRows
      .filter((row: any) =>
        row.version ? getVersionBase(row.version) === base : false,
      )
      .reduce((sum: number, row: any) => sum + Number(row.count), 0);
    adoption = {
      base,
      onLatest,
      pct: counts.approved > 0 ? Math.round((onLatest / counts.approved) * 100) : 0,
    };
  }

  return {
    me: { id: actorId },
    users: counts,
    versions: versionRows.map((row: any) => ({
      version: row.version || "—",
      count: Number(row.count),
    })),
    updates: { total: Number(updateCounts.total), last7d: Number(updateCounts.last7d) },
    logins7d: Number(loginCounts.last7d),
    contacts,
    release: release || null,
    notifiedVersion,
    adoption,
    system: {
      uptimeSeconds: Math.round(process.uptime()),
      dbBytes: Number(sizeRows[0].bytes),
      tables,
    },
    charts: {
      loginSeries: loginSeriesRows.map((r: any) => ({
        label: fmtDay(r.day),
        value: Number(r.count),
      })),
      updateSeries: updateSeriesRows.map((r: any) => ({
        label: fmtDay(r.day),
        value: Number(r.count),
      })),
      auditActions: auditActionRows.map((r: any) => ({
        label: r.action,
        value: Number(r.count),
      })),
    },
  };
};

const getUsers = async () => {
  const [rows]: any = await db.query(
    `SELECT id, username, email, role, isApproved, is_admin, app_version,
            last_login_at, last_seen_at, created_at
     FROM users
     ORDER BY last_login_at IS NULL, last_login_at DESC, id`,
  );
  return rows;
};

const getActivity = async () => {
  const [logins]: any = await db.query(
    `SELECT l.id, l.user_id, u.username, l.ip, l.app_version, l.created_at
     FROM login_events l
     JOIN users u ON u.id = l.user_id
     ORDER BY l.id DESC
     LIMIT 30`,
  );
  const [updates]: any = await db.query(
    `SELECT a.id, a.user_id, u.username, a.from_version, a.to_version, a.created_at
     FROM app_updates a
     JOIN users u ON u.id = a.user_id
     ORDER BY a.id DESC
     LIMIT 30`,
  );
  const [entries]: any = await db.query(
    `SELECT a.id, a.actor_id, u.username AS actor, a.action, a.target_id,
            t.username AS target, a.detail, a.created_at
     FROM admin_audit a
     LEFT JOIN users u ON u.id = a.actor_id
     LEFT JOIN users t ON t.id = a.target_id
     ORDER BY a.id DESC
     LIMIT 30`,
  );
  return { logins, updates, audit: entries };
};

router.get("/", async (req: Request, res: Response) => {
  const user = await getAdminUser(req);
  if (!user) return res.redirect("/admin/login");
  res.send(renderDashboardHtml(isFrench(req)));
});

router.get("/login", async (req: Request, res: Response) => {
  const user = await getAdminUser(req);
  if (user) return res.redirect("/admin");
  res.send(renderLoginHtml(isFrench(req)));
});

router.post("/login", async (req: Request, res: Response) => {
  const key = clientKey(req);
  if (isLoginBlocked(key)) {
    return res.status(429).json({ error: "rate_limited" });
  }

  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "missing" });
  }

  try {
    const [users]: any = await db.query(
      "SELECT * FROM users WHERE username = ? OR email = ?",
      [username, username],
    );
    const user = users[0];
    if (!user) {
      recordLoginFailure(key);
      return res.status(401).json({ error: "invalid" });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match || user.isApproved !== 1 || user.is_admin !== 1) {
      recordLoginFailure(key);
      return res.status(401).json({ error: "invalid" });
    }

    clearLoginFailures(key);
    const stored = await getStoredQuestionKeys(user.id);

    if (stored.length < SECURITY_QUESTIONS.length) {
      setPending2faCookie(
        res,
        buildPendingSecurityToken(user.id, "security-setup", [], "30m"),
      );
      await audit(user.id, "admin_security_setup_started", null, key);
      return res.json({ requiresSetup: true });
    }

    const keys = pickRandomKeys(stored, 2);
    setPending2faCookie(
      res,
      buildPendingSecurityToken(user.id, "security-verify", keys, "10m"),
    );
    const questions = keys.map((k) => {
      const q = questionByKey(k);
      return { key: k, fr: q?.fr ?? k, en: q?.en ?? k };
    });
    await audit(user.id, "admin_security_challenge", null, key);
    res.json({ requiresQuestions: true, questions });
  } catch (err) {
    console.error("[ADMIN LOGIN ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

router.post("/security/setup", async (req: Request, res: Response) => {
  const key = clientKey(req);
  if (isLoginBlocked(key)) {
    return res.status(429).json({ error: "rate_limited" });
  }

  const pending = getPendingSecurity(req);
  if (!pending || pending.purpose !== "security-setup") {
    return res.status(401).json({ error: "expired" });
  }

  const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
  const validKeys = new Set(SECURITY_QUESTIONS.map((q) => q.key));
  const provided: Record<string, string> = {};
  for (const item of answers) {
    if (!item || !item.key || !validKeys.has(item.key)) continue;
    provided[item.key] = String(item.answer ?? "");
  }

  if (SECURITY_QUESTIONS.some((q) => !provided[q.key])) {
    return res.status(400).json({ error: "missing" });
  }

  try {
    if (!(await requireActiveAdmin(pending.id))) {
      clearPending2faCookie(res);
      return res.status(401).json({ error: "expired" });
    }

    await saveSecurityAnswers(pending.id, provided);

    clearPending2faCookie(res);
    clearLoginFailures(key);
    setAdminCookie(res, buildAdminSessionToken(pending.id));
    await audit(pending.id, "admin_security_setup", null, key);
    res.json({ ok: true });
  } catch (err) {
    console.error("[ADMIN SECURITY SETUP ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

router.post("/security/verify", async (req: Request, res: Response) => {
  const key = clientKey(req);
  if (isLoginBlocked(key)) {
    return res.status(429).json({ error: "rate_limited" });
  }

  const pending = getPendingSecurity(req);
  if (!pending || pending.purpose !== "security-verify" || pending.keys.length !== 2) {
    return res.status(401).json({ error: "expired" });
  }

  const answers = Array.isArray(req.body?.answers) ? req.body.answers : [];
  const byKey: Record<string, string> = {};
  for (const item of answers) {
    if (!item || !item.key) continue;
    byKey[item.key] = String(item.answer ?? "");
  }
  if (pending.keys.some((k) => !byKey[k])) {
    return res.status(400).json({ error: "missing" });
  }

  try {
    if (!(await requireActiveAdmin(pending.id))) {
      clearPending2faCookie(res);
      return res.status(401).json({ error: "expired" });
    }

    if (!(await verifySecurityAnswers(pending.id, byKey, pending.keys))) {
      recordLoginFailure(key);
      return res.status(401).json({ error: "invalid" });
    }

    clearLoginFailures(key);
    clearPending2faCookie(res);
    setAdminCookie(res, buildAdminSessionToken(pending.id));
    await audit(pending.id, "admin_login", null, key);
    res.json({ ok: true });
  } catch (err) {
    console.error("[ADMIN SECURITY VERIFY ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

router.post("/logout", async (req: Request, res: Response) => {
  const user = await getAdminUser(req);
  if (user) await audit(user.id, "admin_logout", null, clientKey(req));
  clearAdminCookie(res);
  clearPending2faCookie(res);
  res.json({ ok: true });
});

router.get("/api/overview", requireAdmin, async (req: Request, res: Response) => {
  try {
    res.json(await getOverview(req.user.id));
  } catch (err) {
    console.error("[ADMIN OVERVIEW ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

router.get("/api/users", requireAdmin, async (_req: Request, res: Response) => {
  try {
    res.json(await getUsers());
  } catch (err) {
    console.error("[ADMIN USERS ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

router.get("/api/activity", requireAdmin, async (_req: Request, res: Response) => {
  try {
    res.json(await getActivity());
  } catch (err) {
    console.error("[ADMIN ACTIVITY ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

router.get("/api/contacts", requireAdmin, async (_req: Request, res: Response) => {
  try {
    const [messages, counts] = await Promise.all([
      listContactMessages(100),
      getContactCounts(),
    ]);
    res.json({ messages, counts });
  } catch (err) {
    console.error("[ADMIN CONTACTS ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

router.post("/api/contacts/read-all", requireAdmin, async (req: Request, res: Response) => {
  try {
    const updated = await markAllContactRead();
    await audit(req.user.id, "contact_read_all", null, String(updated));
    res.json({ ok: true, updated });
  } catch (err) {
    console.error("[ADMIN CONTACTS READ ALL ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

router.post("/api/contacts/:id/read", requireAdmin, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "bad_id" });
  try {
    if (!(await markContactRead(id))) return res.status(404).json({ error: "not_found" });
    await audit(req.user.id, "contact_read", id, null);
    res.json({ ok: true });
  } catch (err) {
    console.error("[ADMIN CONTACT READ ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

router.post("/api/contacts/:id/delete", requireAdmin, async (req: Request, res: Response) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "bad_id" });
  try {
    if (!(await deleteContactMessage(id))) {
      return res.status(404).json({ error: "not_found" });
    }
    await audit(req.user.id, "contact_delete", id, null);
    res.json({ ok: true });
  } catch (err) {
    console.error("[ADMIN CONTACT DELETE ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

const userAction = async (
  req: Request,
  res: Response,
  action: string,
  apply: (userId: number, actorId: number) => Promise<boolean>,
  denySelf = false,
) => {
  const targetId = parseId(req.params.id);
  if (!targetId) return res.status(400).json({ error: "bad_id" });
  if (denySelf && targetId === req.user.id) {
    return res.status(400).json({ error: "self_target" });
  }
  try {
    const changed = await apply(targetId, req.user.id);
    if (!changed) return res.status(404).json({ error: "not_found" });
    await audit(req.user.id, action, targetId, null);
    res.json({ ok: true });
  } catch (err) {
    console.error(`[ADMIN ACTION ${action}]`, err);
    res.status(500).json({ error: "server" });
  }
};

router.post("/api/users/:id/approve", requireAdmin, (req, res) =>
  userAction(req, res, "user_approve", async (targetId) => {
    const [result]: any = await db.execute(
      "UPDATE users SET isApproved = 1, approval_token = NULL WHERE id = ?",
      [targetId],
    );
    return result.affectedRows > 0;
  }),
);

router.post("/api/users/:id/revoke", requireAdmin, (req, res) =>
  userAction(
    req,
    res,
    "user_revoke",
    async (targetId) => {
      const [result]: any = await db.execute(
        "UPDATE users SET isApproved = 0 WHERE id = ?",
        [targetId],
      );
      return result.affectedRows > 0;
    },
    true,
  ),
);

router.post("/api/users/:id/admin", requireAdmin, (req, res) =>
  userAction(req, res, "user_promote", async (targetId) => {
    const [result]: any = await db.execute(
      "UPDATE users SET is_admin = 1 WHERE id = ?",
      [targetId],
    );
    return result.affectedRows > 0;
  }),
);

router.post("/api/users/:id/demote", requireAdmin, (req, res) =>
  userAction(
    req,
    res,
    "user_demote",
    async (targetId) => {
      const [result]: any = await db.execute(
        "UPDATE users SET is_admin = 0 WHERE id = ?",
        [targetId],
      );
      return result.affectedRows > 0;
    },
    true,
  ),
);

router.post("/api/check-release", requireAdmin, async (req: Request, res: Response) => {
  try {
    const release = await fetchLatestGitHubRelease();
    await audit(req.user.id, "release_check", null, release?.version || null);
    res.json({ release });
  } catch (err) {
    console.error("[ADMIN RELEASE CHECK ERROR]", err);
    res.status(500).json({ error: "server" });
  }
});

const isFrench = (req: Request): boolean => {
  const lang = req.headers["accept-language"];
  return typeof lang === "string" ? lang.startsWith("fr") : true;
};


export default router;
