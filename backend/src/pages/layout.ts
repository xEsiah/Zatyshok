import { Request, Response } from "express";

/** Liens publics du projet (source unique pour la landing et les pages légales). */
export const SITE = {
  name: "Zatyshok",
  author: "DUPRE Théo",
  email: "esiah.dev@gmail.com",
  github: "https://github.com/xEsiah/Zatyshok",
  gitea: "https://git.cohaise.dev/Esiah",
  releases: "https://github.com/xEsiah/Zatyshok/releases",
  issues: "https://github.com/xEsiah/Zatyshok/issues",
};

export type Lang = "fr" | "en";
export type Theme = "default" | "her" | "him" | "art" | "music";

export interface ThemeInfo {
  id: Theme;
  label: Record<Lang, string>;
  swatch: string;
}

/** Palettes reprises des thèmes du renderer (frontend/src/renderer/src/assets/tailwind.css). */
export const THEMES: ThemeInfo[] = [
  {
    id: "default",
    label: { fr: "Cozy", en: "Cozy" },
    swatch: "linear-gradient(135deg, #d6ad94, #faf7f2)",
  },
  {
    id: "her",
    label: { fr: "Rose", en: "Rose" },
    swatch: "linear-gradient(135deg, #d0a3c9, #e8e5ee)",
  },
  {
    id: "him",
    label: { fr: "Batcave", en: "Batcave" },
    swatch: "linear-gradient(135deg, #ffd31d, #0a0b10)",
  },
  {
    id: "art",
    label: { fr: "Art", en: "Art" },
    swatch: "linear-gradient(135deg, #d1603d, #456b6f)",
  },
  {
    id: "music",
    label: { fr: "Music", en: "Music" },
    swatch: "linear-gradient(135deg, #5c7c8a, #a1b5d8)",
  },
];

const THEME_BG: Record<Theme, string> = {
  default: "#faf7f2",
  her: "#e8e5ee",
  him: "#0a0b10",
  art: "#f4ebd9",
  music: "#e0e5ec",
};

const LANG_COOKIE = "zatyshok_lang";
const THEME_COOKIE = "zatyshok_theme";
const ONE_YEAR = 365 * 24 * 60 * 60 * 1000;

const cookieValue = (req: Request, name: string): string | null => {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) {
      return decodeURIComponent(part.slice(index + 1).trim());
    }
  }
  return null;
};

const isLang = (value: unknown): value is Lang =>
  value === "fr" || value === "en";
const isTheme = (value: unknown): value is Theme =>
  THEMES.some((theme) => theme.id === value);

/** Langue de la page : `?lang=`, puis cookie, puis Accept-Language (FR par défaut). */
export const getLang = (req: Request): Lang => {
  const query = req.query.lang;
  if (isLang(query)) return query;

  const cookie = cookieValue(req, LANG_COOKIE);
  if (isLang(cookie)) return cookie;

  const accept = req.headers["accept-language"];
  if (typeof accept === "string" && /^en\b/i.test(accept)) return "en";
  return "fr";
};

/** Mémorise le choix explicite `?lang=` pour les visites suivantes. */
export const persistLang = (req: Request, res: Response): Lang => {
  const lang = getLang(req);
  if (isLang(req.query.lang)) {
    res.cookie(LANG_COOKIE, lang, {
      maxAge: ONE_YEAR,
      sameSite: "lax",
      httpOnly: false,
    });
  }
  return lang;
};

/** Thème de la page : `?theme=`, puis cookie, puis thème cozy par défaut. */
export const getTheme = (req: Request): Theme => {
  const query = req.query.theme;
  if (isTheme(query)) return query;

  const cookie = cookieValue(req, THEME_COOKIE);
  if (isTheme(cookie)) return cookie;

  return "default";
};

/** Mémorise le choix explicite `?theme=` pour les visites suivantes. */
export const persistTheme = (req: Request, res: Response): Theme => {
  const theme = getTheme(req);
  if (isTheme(req.query.theme)) {
    res.cookie(THEME_COOKIE, theme, {
      maxAge: ONE_YEAR,
      sameSite: "lax",
      httpOnly: false,
    });
  }
  return theme;
};

export const isFrench = (req: Request): boolean => getLang(req) === "fr";

/** Échappe une valeur destinée à du HTML statique. */
export const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Palettes « cozy » des thèmes de l'app, exposées aux pages publiques. */
export const PUBLIC_THEME = `
  :root,
  [data-theme="default"] {
    color-scheme: light;
    --bg: #faf7f2;
    --bg-deep: #f3ede5;
    --card: #ffffff;
    --card-border: rgba(255, 255, 255, 0.7);
    --text: #4e342e;
    --muted: #8d7d77;
    --muted-soft: #bcaaa4;
    --accent: #d6ad94;
    --accent-deep: #8d7d77;
    --rose: #e7cbb9;
    --line: #eee6dd;
    --ok: #7f9a76;
    --danger: #b3564a;
    --shadow-dark: #e0d8cf;
    --shadow-light: #ffffff;
    --btn-bg: #4e342e;
    --btn-hover: #3f2a25;
    --btn-text: #ffffff;
    --radius: 24px;
    --shadow-soft: 8px 8px 16px var(--shadow-dark), -8px -8px 16px var(--shadow-light);
    --shadow-tiny: 4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light);
  }

  [data-theme="her"] {
    color-scheme: light;
    --bg: #e8e5ee;
    --bg-deep: #dfd9e8;
    --card: #f4f1f8;
    --card-border: rgba(255, 255, 255, 0.65);
    --text: #462f5f;
    --muted: #7c6c90;
    --muted-soft: #9c8ac8;
    --accent: #d0a3c9;
    --accent-deep: #b174e8;
    --rose: #e7cbe1;
    --line: #ddd6e6;
    --ok: #7f9a76;
    --danger: #b3564a;
    --shadow-dark: #c4bccb;
    --shadow-light: #ffffff;
    --btn-bg: #462f5f;
    --btn-hover: #35224a;
    --btn-text: #ffffff;
    --radius: 24px;
    --shadow-soft: 8px 8px 16px var(--shadow-dark), -8px -8px 16px var(--shadow-light);
    --shadow-tiny: 4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light);
  }

  [data-theme="him"] {
    color-scheme: dark;
    --bg: #0a0b10;
    --bg-deep: #0f1118;
    --card: #11141a;
    --card-border: #1c2128;
    --text: #eceff1;
    --muted: #b0bec5;
    --muted-soft: #7f8b94;
    --accent: #ffd31d;
    --accent-deep: #ffd31d;
    --rose: #2c3e50;
    --line: #1c2128;
    --ok: #7fd18f;
    --danger: #ff7a6b;
    --shadow-dark: #000000;
    --shadow-light: #1a1e26;
    --btn-bg: #ffd31d;
    --btn-hover: #e6bd19;
    --btn-text: #0a0b10;
    --radius: 12px;
    --shadow-soft: 8px 8px 16px var(--shadow-dark), -8px -8px 16px var(--shadow-light);
    --shadow-tiny: 4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light);
  }

  [data-theme="art"] {
    color-scheme: light;
    --bg: #f4ebd9;
    --bg-deep: #ebe0c8;
    --card: #efe5d1;
    --card-border: rgba(74, 46, 43, 0.15);
    --text: #4a2e2b;
    --muted: #7d6a52;
    --muted-soft: #a99a80;
    --accent: #d1603d;
    --accent-deep: #456b6f;
    --rose: #e3b9a5;
    --line: #e0d3bc;
    --ok: #7f9a76;
    --danger: #a94436;
    --shadow-dark: #d8cdb8;
    --shadow-light: #fdfaf3;
    --btn-bg: #4a2e2b;
    --btn-hover: #3a2321;
    --btn-text: #ffffff;
    --radius: 18px;
    --shadow-soft: 8px 8px 16px var(--shadow-dark), -8px -8px 16px var(--shadow-light);
    --shadow-tiny: 4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light);
  }

  [data-theme="music"] {
    color-scheme: light;
    --bg: #e0e5ec;
    --bg-deep: #d5dbe4;
    --card: #eef2f6;
    --card-border: rgba(22, 41, 56, 0.08);
    --text: #162938;
    --muted: #51687a;
    --muted-soft: #a1b5d8;
    --accent: #5c7c8a;
    --accent-deep: #4a6fa5;
    --rose: #c9d3e0;
    --line: #cfd7e1;
    --ok: #6f9a8a;
    --danger: #b3564a;
    --shadow-dark: #c8d0d8;
    --shadow-light: #ffffff;
    --btn-bg: #162938;
    --btn-hover: #0f1f2b;
    --btn-text: #ffffff;
    --radius: 20px;
    --shadow-soft: 8px 8px 16px var(--shadow-dark), -8px -8px 16px var(--shadow-light);
    --shadow-tiny: 4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light);
  }
`;

export interface PublicDocumentOptions {
  lang: Lang;
  theme?: Theme;
  title: string;
  description: string;
  styles?: string;
  body: string;
  scripts?: string;
}

/** Document HTML commun aux pages publiques (landing + pages légales). */
export const renderPublicDocument = ({
  lang,
  theme = "default",
  title,
  description,
  styles = "",
  body,
  scripts = "",
}: PublicDocumentOptions): string => `<!DOCTYPE html>
<html lang="${lang}" data-theme="${theme}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="theme-color" content="${THEME_BG[theme]}">
  <title>${escapeHtml(title)}</title>
  <link rel="icon" type="image/png" href="/uploads/icon.png">
  <link rel="apple-touch-icon" href="/uploads/icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Quicksand:wght@400;500;600;700&display=swap">
  <style>
    ${PUBLIC_THEME}
    *, *::before, *::after { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body { margin: 0; font-family: 'Quicksand', 'Segoe UI', system-ui, sans-serif; background: var(--bg); color: var(--text); line-height: 1.65; -webkit-font-smoothing: antialiased; transition: background 0.3s ease, color 0.3s ease; }
    img { max-width: 100%; display: block; }
    a { color: inherit; }
    button, input, textarea, select { font: inherit; }
    :focus-visible { outline: 2px solid var(--accent-deep); outline-offset: 3px; }
    ::selection { background: var(--rose); color: var(--text); }
    ${styles}
  </style>
</head>
<body>
${body}
${scripts ? `<script>${scripts}</script>` : ""}
</body>
</html>`;
