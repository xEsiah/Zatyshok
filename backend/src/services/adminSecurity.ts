import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import db from "../config/db.js";

const ADMIN_SESSION_HOURS = 12;
const BCRYPT_ROUNDS = 10;

export interface SecurityQuestion {
  key: string;
  fr: string;
  en: string;
}

/** Pool de 10 questions de sécurité (2 tirées au sort à chaque connexion admin). */
export const SECURITY_QUESTIONS: SecurityQuestion[] = [
  { key: "q_pet", fr: "Quel est le nom de ton premier animal de compagnie ?", en: "What was the name of your first pet?" },
  { key: "q_city", fr: "Dans quelle ville es-tu né·e ?", en: "In which city were you born?" },
  { key: "q_school", fr: "Quel était le nom de ton école primaire ?", en: "What was the name of your primary school?" },
  { key: "q_mother", fr: "Quel est le prénom de ta mère ?", en: "What is your mother's first name?" },
  { key: "q_friend", fr: "Quel est le prénom de ton/ta meilleur·e ami·e d'enfance ?", en: "What was the first name of your childhood best friend?" },
  { key: "q_firstjob", fr: "Quel était ton premier métier ou job étudiant ?", en: "What was your first job?" },
  { key: "q_food", fr: "Quel est ton plat préféré ?", en: "What is your favorite dish?" },
  { key: "q_artist", fr: "Quel est ton artiste ou groupe musical préféré ?", en: "Who is your favorite music artist or band?" },
  { key: "q_car", fr: "Quelle était la marque ou le modèle de ta première voiture ?", en: "What was the make or model of your first car?" },
  { key: "q_book", fr: "Quel est ton film ou livre préféré ?", en: "What is your favorite movie or book?" },
];

export const questionByKey = (key: string): SecurityQuestion | undefined =>
  SECURITY_QUESTIONS.find((q) => q.key === key);

export const pickSecurityQuestions = (n = 2): SecurityQuestion[] => {
  const copy = [...SECURITY_QUESTIONS];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
};

export const normalizeSecurityAnswer = (value: string): string =>
  value.trim().toLowerCase().replace(/\s+/g, " ");

export const buildAdminSessionToken = (userId: number): string =>
  jwt.sign(
    { id: userId, purpose: "admin" },
    process.env.JWT_SECRET as string,
    { expiresIn: `${ADMIN_SESSION_HOURS}h` },
  );

export const buildPendingSecurityToken = (
  userId: number,
  purpose: "security-setup" | "security-verify",
  keys: string[] = [],
  expiresIn: string = "10m",
): string =>
  jwt.sign(
    { id: userId, purpose, keys },
    process.env.JWT_SECRET as string,
    { expiresIn } as jwt.SignOptions,
  );

export const getStoredQuestionKeys = async (userId: number): Promise<string[]> => {
  const [rows]: any = await db.query(
    "SELECT question_key FROM admin_security_questions WHERE user_id = ?",
    [userId],
  );
  return rows.map((r: any) => r.question_key as string);
};

export const pickRandomKeys = (keys: string[], n = 2): string[] => {
  const copy = [...keys];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
};

export const requireActiveAdmin = async (userId: number): Promise<boolean> => {
  const [users]: any = await db.query(
    "SELECT id, isApproved, is_admin FROM users WHERE id = ?",
    [userId],
  );
  const user = users[0];
  return Boolean(user && user.isApproved === 1 && user.is_admin === 1);
};

/** Enregistre (ou remplace) les 10 réponses hachées du compte admin. */
export const saveSecurityAnswers = async (
  userId: number,
  answers: Record<string, string>,
): Promise<void> => {
  for (const q of SECURITY_QUESTIONS) {
    const hash = await bcrypt.hash(normalizeSecurityAnswer(answers[q.key] ?? ""), BCRYPT_ROUNDS);
    await db.execute(
      `INSERT INTO admin_security_questions (user_id, question_key, answer_hash)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE answer_hash = VALUES(answer_hash)`,
      [userId, q.key, hash],
    );
  }
};

/** Vérifie les réponses aux questions tirées au sort. */
export const verifySecurityAnswers = async (
  userId: number,
  answers: Record<string, string>,
  keys: string[],
): Promise<boolean> => {
  for (const key of keys) {
    const [rows]: any = await db.query(
      "SELECT answer_hash FROM admin_security_questions WHERE user_id = ? AND question_key = ?",
      [userId, key],
    );
    const hash = rows[0]?.answer_hash;
    if (!hash || !(await bcrypt.compare(normalizeSecurityAnswer(answers[key] ?? ""), hash))) {
      return false;
    }
  }
  return true;
};
