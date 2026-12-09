import db from "../config/db.js";

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  status: "new" | "read";
  ip: string | null;
  created_at: string;
  read_at: string | null;
}

export interface ContactInput {
  name: string;
  email: string;
  subject: string | null;
  message: string;
}

export type ContactValidation =
  | { ok: true; value: ContactInput }
  | { ok: false; error: "spam" | "missing" | "invalid_email" | "too_short" | "too_long" };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_MIN = 2;
const NAME_MAX = 80;
const EMAIL_MAX = 160;
const SUBJECT_MAX = 120;
const MESSAGE_MIN = 10;
const MESSAGE_MAX = 4000;

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/**
 * Valide un message de contact. `website` est un champ piège (honeypot) :
 * un humain le laisse vide, les robots le remplissent.
 */
export const validateContactInput = (body: unknown): ContactValidation => {
  const data = (body ?? {}) as Record<string, unknown>;

  if (clean(data.website)) {
    return { ok: false, error: "spam" };
  }

  const name = clean(data.name);
  const email = clean(data.email);
  const subject = clean(data.subject);
  const message = clean(data.message);

  if (!name || !email || !message) {
    return { ok: false, error: "missing" };
  }
  if (name.length < NAME_MIN || message.length < MESSAGE_MIN) {
    return { ok: false, error: "too_short" };
  }
  if (
    name.length > NAME_MAX ||
    email.length > EMAIL_MAX ||
    subject.length > SUBJECT_MAX ||
    message.length > MESSAGE_MAX
  ) {
    return { ok: false, error: "too_long" };
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, error: "invalid_email" };
  }

  return {
    ok: true,
    value: { name, email, subject: subject || null, message },
  };
};

export const createContactMessage = async (
  input: ContactInput,
  ip: string | null,
): Promise<number> => {
  const [result]: any = await db.execute(
    `INSERT INTO contact_messages (name, email, subject, message, ip)
     VALUES (?, ?, ?, ?, ?)`,
    [input.name, input.email, input.subject, input.message, ip],
  );
  return Number(result.insertId);
};

export const listContactMessages = async (limit = 100): Promise<ContactMessage[]> => {
  const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 200);
  const [rows]: any = await db.query(
    `SELECT id, name, email, subject, message, status, ip, created_at, read_at
     FROM contact_messages
     ORDER BY status = 'new' DESC, id DESC
     LIMIT ${safeLimit}`,
  );
  return rows as ContactMessage[];
};

export const getContactCounts = async (): Promise<{ total: number; unread: number }> => {
  const [[row]]: any = await db.query(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(status = 'new'), 0) AS unread
     FROM contact_messages`,
  );
  return { total: Number(row.total), unread: Number(row.unread) };
};

export const markContactRead = async (id: number): Promise<boolean> => {
  const [result]: any = await db.execute(
    "UPDATE contact_messages SET status = 'read', read_at = NOW() WHERE id = ? AND status <> 'read'",
    [id],
  );
  return result.affectedRows > 0;
};

export const markAllContactRead = async (): Promise<number> => {
  const [result]: any = await db.execute(
    "UPDATE contact_messages SET status = 'read', read_at = NOW() WHERE status = 'new'",
  );
  return result.affectedRows;
};

export const deleteContactMessage = async (id: number): Promise<boolean> => {
  const [result]: any = await db.execute("DELETE FROM contact_messages WHERE id = ?", [id]);
  return result.affectedRows > 0;
};
