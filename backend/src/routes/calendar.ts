import { Router, Request, Response } from "express";
import auth from "../middlewares/auth.js";
import db from "../config/db.js";
import { deleteExternal, pushEntry } from "../services/calendarSync/orchestrator.js";
import { normalizeTime } from "../services/calendarSync/timeParser.js";
import multer from "multer";
import path from "path";
import fs from "fs/promises";
import { existsSync } from "fs";

const router = Router();

const audioStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, "uploads/audio/");
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname) || ".webm";
    cb(null, "audio-" + uniqueSuffix + ext);
  },
});

const uploadAudio = multer({
  storage: audioStorage,
  limits: { fileSize: 25 * 1024 * 1024 },
});

const AUDIO_DIR = path.resolve("uploads/audio");

const deleteAudioFile = async (mediaUrl: string | null) => {
  if (!mediaUrl || !mediaUrl.startsWith("uploads/audio/")) return;
  const fullPath = path.resolve(mediaUrl);
  if (!fullPath.startsWith(AUDIO_DIR + path.sep)) return;
  if (!existsSync(fullPath)) return;
  await fs
    .unlink(fullPath)
    .catch((err) => console.error("Délétion ratée:", err));
};

router.get("/", auth, async (req: Request, res: Response) => {
  try {
    const [rows]: any = await db.query(
      "SELECT * FROM calendar_entries WHERE user_id = ? ORDER BY date ASC",
      [req.user.id],
    );

    const expandedEntries: any[] = [];
    const today = new Date();

    rows.forEach((entry: any) => {
      let dateStr = entry.date;
      if (entry.date instanceof Date) {
        const pad = (n: number) => n.toString().padStart(2, "0");
        dateStr = `${entry.date.getFullYear()}-${pad(entry.date.getMonth() + 1)}-${pad(entry.date.getDate())}`;
      } else if (typeof entry.date === "string") {
        dateStr = entry.date.split("T")[0];
      }

      const baseEntry = { ...entry, date: dateStr };
      expandedEntries.push(baseEntry);

      if (baseEntry.is_recurring && baseEntry.recurrence_rule) {
        let currentDate = new Date(baseEntry.date);
        const rule = baseEntry.recurrence_rule;

        const limitDate = new Date();
        if (rule === "daily") limitDate.setMonth(limitDate.getMonth() + 2);
        else if (rule === "weekly")
          limitDate.setMonth(limitDate.getMonth() + 6);
        else if (rule === "monthly")
          limitDate.setFullYear(limitDate.getFullYear() + 2);
        else if (rule === "yearly")
          limitDate.setFullYear(limitDate.getFullYear() + 5);

        while (true) {
          if (rule === "daily") {
            currentDate.setUTCDate(currentDate.getUTCDate() + 1);
          } else if (rule === "weekly") {
            currentDate.setUTCDate(currentDate.getUTCDate() + 7);
          } else if (rule === "monthly") {
            currentDate.setUTCMonth(currentDate.getUTCMonth() + 1);
          } else if (rule === "yearly") {
            currentDate.setUTCFullYear(currentDate.getUTCFullYear() + 1);
          } else {
            break;
          }

          if (currentDate > limitDate) break;

          expandedEntries.push({
            ...baseEntry,
            id: `${baseEntry.id}-${currentDate.toISOString().split("T")[0]}`,
            date: currentDate.toISOString().split("T")[0],
          });
        }
      }
    });

    res.json(expandedEntries);
  } catch (err) {
    res.status(500).json({ error: "Database error" });
  }
});

router.post("/", auth, async (req: Request, res: Response) => {
  const {
    text,
    date,
    moment,
    category,
    entry_type = "text",
    media_url = null,
    is_recurring = 0,
    recurrence_rule = null,
    all_day = 0,
    start_time = null,
    end_time = null,
  } = req.body;
  try {
    const allDayValue = all_day ? 1 : 0;
    const startTimeValue = allDayValue ? null : normalizeTime(start_time);
    const normalizedEnd = allDayValue || !startTimeValue ? null : normalizeTime(end_time);
    const endTimeValue =
      normalizedEnd && normalizedEnd !== startTimeValue ? normalizedEnd : null;
    const [result]: any = await db.execute(
      "INSERT INTO calendar_entries (text, date, moment, category, entry_type, media_url, is_recurring, recurrence_rule, all_day, start_time, end_time, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        text,
        date,
        moment,
        category,
        entry_type,
        media_url,
        is_recurring,
        recurrence_rule,
        allDayValue,
        startTimeValue,
        endTimeValue,
        req.user.id,
      ],
    );
    const entryId = result.insertId;
    const [rows]: any = await db.query(
      "SELECT * FROM calendar_entries WHERE id = ? AND user_id = ?",
      [entryId, req.user.id],
    );
    if (rows.length) {
      void pushEntry(req.user.id, rows[0]);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Database error" });
  }
});

router.post(
  "/upload-audio",
  auth,
  uploadAudio.single("audio"),
  async (req: any, res: Response) => {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    res.json({ mediaUrl: `uploads/audio/${req.file.filename}` });
  },
);

router.patch("/:id", auth, async (req: Request, res: Response) => {
  const { id } = req.params;
  const {
    text,
    date,
    moment,
    category,
    entry_type,
    media_url,
    is_recurring,
    recurrence_rule,
    all_day,
    start_time,
    end_time,
  } = req.body;
  try {
    const [existing]: any = await db.query(
      "SELECT * FROM calendar_entries WHERE id = ? AND user_id = ?",
      [id, req.user.id],
    );

    if (existing.length === 0) {
      return res.status(404).json({ error: "Ressource non trouvée" });
    }

    const current = existing[0];
    const mediaUrlChanged =
      media_url !== undefined && media_url !== current.media_url;
    const nextAllDay =
      all_day !== undefined ? (all_day ? 1 : 0) : current.all_day;
    const nextStartTime = nextAllDay
      ? null
      : start_time !== undefined
        ? normalizeTime(start_time)
        : normalizeTime(current.start_time);
    const rawEndTime = nextAllDay || !nextStartTime
      ? null
      : end_time !== undefined
        ? normalizeTime(end_time)
        : normalizeTime(current.end_time);
    const nextEndTime =
      rawEndTime && rawEndTime !== nextStartTime ? rawEndTime : null;

    await db.execute(
      "UPDATE calendar_entries SET text = ?, date = ?, moment = ?, category = ?, entry_type = ?, media_url = ?, is_recurring = ?, recurrence_rule = ?, all_day = ?, start_time = ?, end_time = ? WHERE id = ? AND user_id = ?",
      [
        text !== undefined ? text : current.text,
        date !== undefined ? date : current.date,
        moment !== undefined ? moment : current.moment,
        category !== undefined ? category : current.category,
        entry_type !== undefined ? entry_type : current.entry_type,
        media_url !== undefined ? media_url : current.media_url,
        is_recurring !== undefined ? is_recurring : current.is_recurring,
        recurrence_rule !== undefined
          ? recurrence_rule
          : current.recurrence_rule,
        nextAllDay,
        nextStartTime,
        nextEndTime,
        id,
        req.user.id,
      ],
    );

    if (mediaUrlChanged) {
      await deleteAudioFile(current.media_url);
    }

    const [updatedRows]: any = await db.query(
      "SELECT * FROM calendar_entries WHERE id = ? AND user_id = ?",
      [id, req.user.id],
    );
    if (updatedRows.length) {
      void pushEntry(req.user.id, updatedRows[0]);
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Database error" });
  }
});

router.delete("/:id", auth, async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const [rows]: any = await db.query(
      "SELECT media_url FROM calendar_entries WHERE id = ? AND user_id = ?",
      [id, req.user.id],
    );

    if (rows.length === 0) {
      return res
        .status(404)
        .json({ error: "Ressource non trouvée ou non autorisée" });
    }

    // Supprime d'abord les événements externes liés (les mappings sont
    // supprimés en cascade avec l'entrée).
    await deleteExternal(req.user.id, Number(id)).catch((err) =>
      console.error(`[SYNC] delete external entry ${id}:`, err),
    );

    await db.execute("DELETE FROM calendar_entries WHERE id = ? AND user_id = ?", [
      id,
      req.user.id,
    ]);

    await deleteAudioFile(rows[0].media_url);

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Database error" });
  }
});

export default router;
