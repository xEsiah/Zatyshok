import { Request, Response, Router } from "express";
import { getLatestReleaseInfo } from "../services/releaseService.js";
import {
  escapeHtml,
  Lang,
  persistLang,
  persistTheme,
  renderPublicDocument,
  SITE,
  Theme,
  THEMES,
} from "./layout.js";

const router = Router();

const ICONS = {
  planner: "/static/icons/calendar.png",
  mood: "/static/icons/brain.png",
  budget: "/static/icons/money-bag.png",
  audio: "/static/icons/microphone.png",
  music: "/static/icons/headphones.png",
  sync: "/static/icons/sparkles.png",
  weather: "/static/icons/partly-cloudy.png",
  mail: "/static/icons/envelope.png",
};

const PREVIEW_IMAGE = "/static/preview-layout50.webp";

interface ReleaseInfo {
  version: string;
  url: string;
}

interface Copy {
  navFeatures: string;
  navPreview: string;
  navSource: string;
  navContact: string;
  download: string;
  langLabel: string;
  heroBadge: string;
  heroTitle: string;
  heroText: string;
  heroNote: string;
  heroCta: string;
  heroSecondary: string;
  heroChips: string[];
  today: string;
  morning: string;
  moodLabel: string;
  moodValue: string;
  budgetLabel: string;
  budgetValue: string;
  weatherLabel: string;
  weatherValue: string;
  scrollCue: string;
  featuresEyebrow: string;
  featuresTitle: string;
  featuresText: string;
  features: { icon: string; title: string; text: string }[];
  previewEyebrow: string;
  previewTitle: string;
  previewText: string;
  previewBullets: string[];
  previewCaption: string;
  previewHint: string;
  railPrev: string;
  railNext: string;
  themeLabel: string;
  screenshotAlt: string;
  sourceEyebrow: string;
  sourceTitle: string;
  sourceText: string;
  sourceHint: string;
  sourceCards: { mark: string; title: string; text: string; href: string }[];
  contactEyebrow: string;
  contactTitle: string;
  contactText: string;
  contactNote: string;
  name: string;
  email: string;
  subject: string;
  optional: string;
  message: string;
  namePlaceholder: string;
  emailPlaceholder: string;
  subjectPlaceholder: string;
  messagePlaceholder: string;
  send: string;
  sending: string;
  success: string;
  errors: {
    missing: string;
    invalid_email: string;
    too_short: string;
    too_long: string;
    rate_limited: string;
    server: string;
  };
  footerRights: string;
  privacy: string;
  terms: string;
  footerNote: string;
}

const getCopy = (lang: Lang): Copy =>
  lang === "fr"
    ? {
        navFeatures: "Fonctionnalités",
        navPreview: "Aperçu",
        navSource: "Le projet",
        navContact: "Contact",
        download: "Télécharger",
        langLabel: "Langue",
        heroBadge: "Windows · macOS · Linux",
        heroTitle: "Ton quotidien, en douceur.",
        heroText:
          "Calendrier, humeur, budget, notes et musique réunis dans un espace chaleureux. Tes données restent chez toi, et ton agenda se synchronise avec Google et iCloud.",
        heroNote: "Gratuit · Open source · Sans publicité",
        heroCta: "Télécharger l'application",
        heroSecondary: "Voir sur GitHub",
        heroChips: ["2 sens", "Journées entières", "Google & Apple"],
        today: "Aujourd'hui",
        morning: "09:00 · Morning",
        moodLabel: "Humeur",
        moodValue: "Serein",
        budgetLabel: "Budget",
        budgetValue: "42 % du mois",
        weatherLabel: "Météo",
        weatherValue: "18° · Doux",
        scrollCue: "Fais défiler",
        featuresEyebrow: "Fonctionnalités",
        featuresTitle: "Tout ce qu'il te faut, sans le bruit.",
        featuresText:
          "Des outils pensés pour être utilisés tous les jours, pas pour collectionner des notifications.",
        features: [
          {
            icon: ICONS.planner,
            title: "Planner",
            text: "Objectifs, événements et pensées, posés sur un calendrier qui respire.",
          },
          {
            icon: ICONS.mood,
            title: "Humeur",
            text: "Un suivi tendre de tes journées, avec un historique clair et lisible.",
          },
          {
            icon: ICONS.budget,
            title: "Budget",
            text: "Catégories, dépenses et reste à vivre, sans tableur ni prise de tête.",
          },
          {
            icon: ICONS.audio,
            title: "Notes audio",
            text: "Enregistre une idée avant qu'elle ne file, et retrouve-la au bon moment.",
          },
          {
            icon: ICONS.music,
            title: "Musique & météo",
            text: "Spotify et la météo dans des widgets discrets, au même endroit.",
          },
          {
            icon: ICONS.sync,
            title: "Synchronisation",
            text: "Google Calendar et iCloud, dans les deux sens, journées entières comprises.",
          },
        ],
        previewEyebrow: "Aperçu",
        previewTitle: "Ton agenda, partout.",
        previewText:
          "Zatyshok relie ton planning intérieur à ton calendrier réel, sans te demander de choisir entre les deux.",
        previewBullets: [
          "Synchronisation bidirectionnelle avec Google Calendar et Apple Calendar (iCloud).",
          "Tu choisis une heure de début et de fin ; sans heure, le moment (matin, après-midi, soir, nuit) devient le créneau par défaut de la synchronisation.",
          "Les journées entières restent des dates, sans heure parasite.",
          "Les notes restent privées : seuls les événements et objectifs sont synchronisés.",
        ],
        previewCaption:
          "La vraie interface : tes journées avec heure, humeur, budget et météo.",
        previewHint: "Fais glisser vers la droite",
        railPrev: "Précédent",
        railNext: "Suivant",
        themeLabel: "Thème",
        screenshotAlt: "Aperçu de l'interface de l'application Zatyshok",
        sourceEyebrow: "Le projet",
        sourceTitle: "Ouvert par choix.",
        sourceText:
          "Le code est public, les releases aussi. Suis le développement sur GitHub, retrouve mes autres projets sur mon Gitea, ou simplement écris-moi.",
        sourceHint: "Fais glisser vers la droite",
        sourceCards: [
          {
            mark: "GH",
            title: "GitHub",
            text: "Code source, releases et issues.",
            href: SITE.github,
          },
          {
            mark: "GT",
            title: "Gitea",
            text: "Mon profil et mes autres projets.",
            href: SITE.gitea,
          },
          {
            mark: "↓",
            title: "Releases",
            text: "Toutes les versions, pour tous les systèmes.",
            href: SITE.releases,
          },
          {
            mark: "!",
            title: "Issues",
            text: "Un bug à signaler, une idée à proposer.",
            href: SITE.issues,
          },
          {
            mark: "@",
            title: "Email",
            text: "Le plus simple pour me joindre.",
            href: `mailto:${SITE.email}`,
          },
        ],
        contactEyebrow: "Contact",
        contactTitle: "Un mot, une idée, un bug ?",
        contactText:
          "Le message arrive directement dans l'administration. Je lis tout, et je réponds dès que possible.",
        contactNote:
          "Pas de newsletter, pas de revente : ton message sert uniquement à te répondre. Voir la politique de confidentialité.",
        name: "Nom",
        email: "Email",
        subject: "Sujet",
        optional: "optionnel",
        message: "Message",
        namePlaceholder: "Comment puis-je t'appeler ?",
        emailPlaceholder: "toi@exemple.com",
        subjectPlaceholder: "Une idée, un bug, une question…",
        messagePlaceholder: "Raconte-moi ce qui se passe.",
        send: "Envoyer le message",
        sending: "Envoi…",
        success: "Merci ! Ton message est bien arrivé.",
        errors: {
          missing: "Remplis le nom, l'email et le message.",
          invalid_email: "Cette adresse email ne semble pas valide.",
          too_short: "Le nom ou le message est un peu trop court.",
          too_long: "Un des champs est trop long.",
          rate_limited: "Trop de messages envoyés. Réessaie dans un moment.",
          server:
            "L'envoi a échoué. Tu peux réessayer ou m'écrire directement.",
        },
        footerRights: "Tous droits réservés.",
        privacy: "Confidentialité",
        terms: "CGU",
        footerNote: "Fait avec soin, à la maison.",
      }
    : {
        navFeatures: "Features",
        navPreview: "Preview",
        navSource: "The project",
        navContact: "Contact",
        download: "Download",
        langLabel: "Language",
        heroBadge: "Windows · macOS · Linux",
        heroTitle: "Your everyday life, softly.",
        heroText:
          "Calendar, mood, budget, notes and music in one warm space. Your data stays with you, and your schedule syncs with Google and iCloud.",
        heroNote: "Free · Open source · No ads",
        heroCta: "Download the app",
        heroSecondary: "View on GitHub",
        heroChips: ["Two-way", "All-day", "Google & Apple"],
        today: "Today",
        morning: "09:00 · Morning",
        moodLabel: "Mood",
        moodValue: "Calm",
        budgetLabel: "Budget",
        budgetValue: "42% of the month",
        weatherLabel: "Weather",
        weatherValue: "18° · Mild",
        scrollCue: "Scroll down",
        featuresEyebrow: "Features",
        featuresTitle: "Everything you need, none of the noise.",
        featuresText:
          "Tools designed to be used every day, not to collect notifications.",
        features: [
          {
            icon: ICONS.planner,
            title: "Planner",
            text: "Goals, events and thoughts, laid out on a calendar that breathes.",
          },
          {
            icon: ICONS.mood,
            title: "Mood",
            text: "A gentle daily check-in, with a clear and readable history.",
          },
          {
            icon: ICONS.budget,
            title: "Budget",
            text: "Categories, spending and what is left, without a spreadsheet.",
          },
          {
            icon: ICONS.audio,
            title: "Audio notes",
            text: "Capture an idea before it slips away, and find it again later.",
          },
          {
            icon: ICONS.music,
            title: "Music & weather",
            text: "Spotify and the forecast in quiet widgets, all in one place.",
          },
          {
            icon: ICONS.sync,
            title: "Sync",
            text: "Google Calendar and iCloud, both ways, all-day events included.",
          },
        ],
        previewEyebrow: "Preview",
        previewTitle: "Your schedule, everywhere.",
        previewText:
          "Zatyshok connects your inner planning to your real calendar, without making you choose.",
        previewBullets: [
          "Two-way sync with Google Calendar and Apple Calendar (iCloud).",
          "Pick a start and end time; without one, the moment (morning, afternoon, evening, night) becomes the default sync slot.",
          "All-day entries stay whole dates, with no stray time.",
          "Notes stay private: only events and goals are synchronised.",
        ],
        previewCaption:
          "The real interface: your days with time, mood, budget and weather.",
        previewHint: "Drag to the right",
        railPrev: "Previous",
        railNext: "Next",
        themeLabel: "Theme",
        screenshotAlt: "Zatyshok app interface preview",
        sourceEyebrow: "The project",
        sourceTitle: "Open by choice.",
        sourceText:
          "The code is public, and so are the releases. Follow development on GitHub, find my other projects on my Gitea, or simply write to me.",
        sourceHint: "Drag to the right",
        sourceCards: [
          {
            mark: "GH",
            title: "GitHub",
            text: "Source code, releases and issues.",
            href: SITE.github,
          },
          {
            mark: "GT",
            title: "Gitea",
            text: "My profile and other projects.",
            href: SITE.gitea,
          },
          {
            mark: "↓",
            title: "Releases",
            text: "Every version, for every platform.",
            href: SITE.releases,
          },
          {
            mark: "!",
            title: "Issues",
            text: "A bug to report, an idea to share.",
            href: SITE.issues,
          },
          {
            mark: "@",
            title: "Email",
            text: "The simplest way to reach me.",
            href: `mailto:${SITE.email}`,
          },
        ],
        contactEyebrow: "Contact",
        contactTitle: "A word, an idea, a bug?",
        contactText:
          "Messages land straight in the admin. I read everything and reply as soon as I can.",
        contactNote:
          "No newsletter, no resale: your message is only used to reply. See the privacy policy.",
        name: "Name",
        email: "Email",
        subject: "Subject",
        optional: "optional",
        message: "Message",
        namePlaceholder: "What should I call you?",
        emailPlaceholder: "you@example.com",
        subjectPlaceholder: "An idea, a bug, a question…",
        messagePlaceholder: "Tell me what is going on.",
        send: "Send message",
        sending: "Sending…",
        success: "Thanks! Your message is on its way.",
        errors: {
          missing: "Please fill in your name, email and message.",
          invalid_email: "That email address does not look valid.",
          too_short: "The name or message is a little too short.",
          too_long: "One of the fields is too long.",
          rate_limited: "Too many messages. Please try again later.",
          server: "Sending failed. Try again or email me directly.",
        },
        footerRights: "All rights reserved.",
        privacy: "Privacy",
        terms: "Terms",
        footerNote: "Made with care, at home.",
      };

/** Les tags GitHub sont `vX.Y.Z` : on retire le préfixe pour éviter `v v2.4.1`. */
const formatVersion = (version?: string): string =>
  version ? version.replace(/^v/i, "") : "";

const renderFeature = (feature: {
  icon: string;
  title: string;
  text: string;
}): string => `
  <article class="feature">
    <span class="feature-icon"><img src="${feature.icon}" alt="" loading="lazy" width="34" height="34"></span>
    <h3>${escapeHtml(feature.title)}</h3>
    <p>${escapeHtml(feature.text)}</p>
  </article>`;

const renderSourceCard = (card: {
  mark: string;
  title: string;
  text: string;
  href: string;
}): string => `
  <a class="source-card" href="${card.href}" target="_blank" rel="noopener noreferrer">
    <span class="mark" aria-hidden="true">${escapeHtml(card.mark)}</span>
    <span><strong>${escapeHtml(card.title)}</strong><small>${escapeHtml(card.text)}</small></span>
    <span class="arrow" aria-hidden="true">↗</span>
  </a>`;

const renderThemeSwitch = (lang: Lang, theme: Theme): string => `
  <div class="switch theme-switch" role="group" aria-label="${lang === "fr" ? "Thème" : "Theme"}">
    ${THEMES.map(
      (item) => `<a
        class="swatch${item.id === theme ? " active" : ""}"
        href="?lang=${lang}&amp;theme=${item.id}"
        data-theme-id="${item.id}"
        style="--swatch:${item.swatch}"
        title="${escapeHtml(item.label[lang])}"
        aria-label="${escapeHtml(item.label[lang])}"
        aria-current="${item.id === theme ? "true" : "false"}"
      ></a>`,
    ).join("")}
  </div>`;

const renderHomePage = (
  lang: Lang,
  theme: Theme,
  release: ReleaseInfo | null,
): string => {
  const t = getCopy(lang);
  const fr = lang === "fr";
  const downloadUrl = release?.url || SITE.releases;
  const version = formatVersion(release?.version);
  const versionPill = version
    ? `${t.heroBadge} · v${escapeHtml(version)}`
    : t.heroBadge;
  const switchLang = (target: Lang) => `?lang=${target}&amp;theme=${theme}`;

  const styles = `
    html { scroll-behavior: smooth; }
    .wrap { width: min(1160px, calc(100% - 48px)); margin: 0 auto; }
    .nav { position: fixed; inset: 0 0 auto; z-index: 30; backdrop-filter: blur(16px); background: color-mix(in srgb, var(--bg) 84%, transparent); border-bottom: 1px solid var(--line); }
    .nav-inner { display: flex; align-items: center; gap: 20px; height: 74px; }
    .brand { display: flex; align-items: center; gap: 12px; text-decoration: none; font-weight: 700; font-size: 1.15rem; }
    .brand img { width: 40px; height: 40px; border-radius: 12px; box-shadow: 0 0 0 1px var(--line), 0 8px 18px rgba(78, 52, 46, 0.12); }
    .nav-links { display: flex; align-items: center; gap: 20px; margin-left: 8px; }
    .nav-links a { text-decoration: none; font-size: 0.92rem; font-weight: 600; color: var(--muted); transition: color 0.2s; }
    .nav-links a:hover { color: var(--text); }
    .nav-cta { margin-left: auto; display: flex; align-items: center; gap: 10px; }
    .switch { display: inline-flex; align-items: center; gap: 2px; padding: 3px; border-radius: 999px; background: var(--card); box-shadow: var(--shadow-tiny); border: 1px solid var(--line); }
    .lang-switch a { display: inline-flex; align-items: center; justify-content: center; min-width: 34px; padding: 5px 9px; border-radius: 999px; font-size: 0.76rem; font-weight: 700; text-decoration: none; color: var(--muted); letter-spacing: 0.04em; }
    .theme-switch { gap: 4px; padding: 4px 6px; }
    .swatch { width: 20px; height: 20px; border-radius: 50%; background: var(--swatch); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.14); transition: transform 0.2s ease, box-shadow 0.2s ease; }
    .swatch:hover { transform: scale(1.14); }
    .swatch.active { box-shadow: 0 0 0 2px var(--card), 0 0 0 3px var(--btn-bg); }
    .switch .active[href]:not(.swatch) { background: var(--btn-bg); color: var(--btn-text); }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 0; border-radius: 14px; padding: 13px 22px; font-weight: 700; font-size: 0.95rem; text-decoration: none; cursor: pointer; transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease; }
    .btn:hover { transform: translateY(-2px); }
    .btn.primary { background: var(--btn-bg); color: var(--btn-text); box-shadow: 0 10px 22px rgba(0, 0, 0, 0.18); }
    .btn.primary:hover { background: var(--btn-hover); }
    .btn.ghost { background: var(--card); color: var(--text); box-shadow: var(--shadow-tiny); }
    .btn.full { width: 100%; }
    .btn.small { padding: 9px 16px; font-size: 0.86rem; border-radius: 12px; }

    /* Chaque section occupe une hauteur d'écran et sert de point d'ancrage. */
    .snap { position: relative; min-height: 100svh; display: flex; flex-direction: column; justify-content: center; padding: 104px 0 56px; }
    .scroll-cue { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); display: inline-flex; flex-direction: column; align-items: center; gap: 6px; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: var(--muted-soft); text-decoration: none; }
    .scroll-cue::after { content: ""; width: 1px; height: 30px; background: linear-gradient(var(--muted-soft), transparent); }

    .hero { padding-top: 108px; overflow: hidden; }
    .hero::before, .hero::after { content: ""; position: absolute; border-radius: 50%; filter: blur(10px); pointer-events: none; }
    .hero::before { width: 540px; height: 540px; background: radial-gradient(circle, color-mix(in srgb, var(--accent) 32%, transparent), transparent 65%); top: -220px; right: -120px; }
    .hero::after { width: 440px; height: 440px; background: radial-gradient(circle, color-mix(in srgb, var(--muted-soft) 26%, transparent), transparent 65%); bottom: -240px; left: -160px; }
    .hero-inner { position: relative; display: grid; grid-template-columns: 1.02fr 0.98fr; gap: clamp(24px, 4vw, 56px); align-items: center; }
    .pill { display: inline-flex; align-items: center; gap: 8px; background: var(--card); border: 1px solid var(--line); border-radius: 999px; padding: 6px 13px; font-size: 0.78rem; font-weight: 700; letter-spacing: 0.02em; color: var(--muted); box-shadow: var(--shadow-tiny); }
    .pill .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ok); box-shadow: 0 0 0 4px rgba(127, 154, 118, 0.16); }
    h1 { font-family: 'Fraunces', Georgia, serif; font-weight: 600; font-size: clamp(2.5rem, 6.4vh + 0.6vw, 4.3rem); line-height: 1.04; letter-spacing: -0.025em; margin: 18px 0 16px; }
    .lede { font-size: clamp(1rem, 1.4vh + 0.5vw, 1.12rem); color: var(--muted); max-width: 34rem; margin: 0; }
    .cta-row { display: flex; flex-wrap: wrap; gap: 12px; margin: 26px 0 14px; }
    .micro { font-size: 0.8rem; color: var(--muted-soft); margin: 0; font-weight: 600; letter-spacing: 0.02em; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; list-style: none; padding: 0; margin: 22px 0 0; }
    .chips li { font-size: 0.76rem; font-weight: 700; color: var(--accent-deep); background: var(--card); border: 1px solid var(--line); padding: 5px 11px; border-radius: 999px; }

    .hero-art { position: relative; min-height: min(56svh, 470px); display: grid; place-items: center; }
    .art-ring { position: absolute; width: min(38vw, 330px); aspect-ratio: 1; border-radius: 50%; background: linear-gradient(145deg, color-mix(in srgb, var(--accent) 44%, transparent), color-mix(in srgb, var(--card) 30%, transparent)); filter: blur(2px); }
    .app-tile { position: relative; z-index: 2; background: var(--card); border-radius: 36px; padding: clamp(20px, 3vh, 30px) 34px clamp(16px, 2.4vh, 24px); text-align: center; box-shadow: var(--shadow-soft), 0 0 0 1px var(--card-border) inset; }
    .app-tile img { width: clamp(78px, 14vh, 108px); height: clamp(78px, 14vh, 108px); border-radius: 26px; margin: 0 auto 14px; box-shadow: 0 14px 28px rgba(78, 52, 46, 0.18); }
    .app-tile strong { display: block; font-size: 1.1rem; letter-spacing: 0.01em; }
    .app-tile span { font-size: 0.78rem; color: var(--muted-soft); font-weight: 600; }
    .float-card { position: absolute; z-index: 3; display: flex; align-items: center; gap: 10px; background: var(--card); border-radius: 16px; padding: 10px 14px; box-shadow: var(--shadow-tiny); border: 1px solid var(--line); animation: float 6s ease-in-out infinite; }
    .float-card img { width: 28px; height: 28px; }
    .float-card b { display: block; font-size: 0.78rem; line-height: 1.25; }
    .float-card span { display: block; font-size: 0.7rem; color: var(--muted); font-weight: 600; }
    .float-card.cal { left: 0; top: 12%; animation-delay: 0.4s; }
    .float-card.mood { right: -4px; top: 26%; animation-delay: 1.2s; }
    .float-card.budget { left: 2%; bottom: 20%; animation-delay: 2s; }
    .float-card.weather { right: 4%; bottom: 8%; animation-delay: 2.8s; }
    @keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }

    .section-head { max-width: 660px; margin-bottom: clamp(20px, 4vh, 34px); }
    .eyebrow { display: inline-block; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: var(--accent-deep); margin-bottom: 10px; }
    h2 { font-family: 'Fraunces', Georgia, serif; font-weight: 600; font-size: clamp(1.9rem, 4.4vh, 2.7rem); line-height: 1.12; letter-spacing: -0.02em; margin: 0 0 12px; }
    .section-head p, .lede-soft { color: var(--muted); margin: 0; font-size: 1rem; }

    .features-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
    .feature { background: var(--card); border: 1px solid var(--card-border); border-radius: var(--radius); padding: clamp(16px, 2.6vh, 24px); box-shadow: var(--shadow-tiny); transition: transform 0.25s ease, box-shadow 0.25s ease; }
    .feature:hover { transform: translateY(-4px); box-shadow: var(--shadow-soft); }
    .feature-icon { display: inline-grid; place-items: center; width: 52px; height: 52px; border-radius: 16px; background: var(--bg); box-shadow: inset 2px 2px 6px var(--shadow-dark), inset -2px -2px 6px var(--shadow-light); margin-bottom: 14px; }
    .feature-icon img { width: 30px; height: 30px; filter: drop-shadow(0 0 0.6px rgba(0,0,0,0.35)) drop-shadow(0 1px 1.5px rgba(0,0,0,0.15)); }
    .feature h3 { margin: 0 0 6px; font-size: 1.03rem; }
    .feature p { margin: 0; color: var(--muted); font-size: 0.9rem; line-height: 1.55; }

    /* Rails horizontaux : le contenu se découvre en glissant vers la droite. */
    .rail { display: flex; gap: 22px; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scrollbar-width: thin; scrollbar-color: var(--line) transparent; padding: 6px 2px 18px; }
    .rail > * { flex: 0 0 auto; scroll-snap-align: start; }
    .rail::-webkit-scrollbar { height: 8px; }
    .rail::-webkit-scrollbar-thumb { background: var(--line); border-radius: 999px; }
    .rail-hint { display: inline-flex; align-items: center; gap: 8px; margin-top: 2px; font-size: 0.74rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--muted-soft); }
    .rail-hint::after { content: "→"; font-size: 1rem; }
    .section-head.row { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; max-width: none; }
    .section-head.row > div { max-width: 640px; }
    .rail-controls { display: flex; gap: 8px; flex: 0 0 auto; padding-bottom: 4px; }
    .rail-btn { width: 42px; height: 42px; display: grid; place-items: center; border-radius: 50%; border: 1px solid var(--line); background: var(--card); color: var(--text); font-size: 1.3rem; line-height: 1; cursor: pointer; box-shadow: var(--shadow-tiny); transition: transform 0.2s ease, background 0.2s ease; }
    .rail-btn:hover { transform: translateY(-2px); background: var(--bg-deep); }

    .preview-rail { align-items: center; justify-content: flex-start; }
    .preview-copy { width: min(430px, 84vw); }
    .bullets { list-style: none; padding: 0; margin: 22px 0 0; display: grid; gap: 12px; }
    .bullets li { display: grid; grid-template-columns: 26px 1fr; gap: 12px; align-items: start; color: var(--muted); font-size: 0.93rem; }
    .bullets li::before { content: "✓"; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--card); color: var(--ok); font-weight: 800; font-size: 0.8rem; box-shadow: var(--shadow-tiny); }
    .preview-shot { width: auto; max-width: min(600px, 84vw); display: flex; flex-direction: column; align-items: center; }
    .shot-frame { background: var(--card); border-radius: 30px; padding: 12px; box-shadow: var(--shadow-soft); border: 1px solid var(--line); max-width: 100%; }
    .shot-frame img { display: block; width: auto; max-width: 100%; height: auto; max-height: min(48svh, 560px); object-fit: contain; border-radius: 20px; background: var(--bg-deep); }
    .shot-caption { font-size: 0.76rem; color: var(--muted-soft); text-align: center; margin: 12px 4px 0; font-weight: 600; }

    .source-rail { padding-bottom: 22px; }
    .source-card { width: min(280px, 78vw); display: flex; align-items: center; gap: 14px; background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); padding: 20px 22px; text-decoration: none; box-shadow: var(--shadow-tiny); transition: transform 0.25s ease, box-shadow 0.25s ease; }
    .source-card:hover { transform: translateY(-4px); box-shadow: var(--shadow-soft); }
    .source-card .mark { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 14px; background: var(--bg); font-weight: 800; font-size: 1.1rem; color: var(--accent-deep); box-shadow: inset 2px 2px 6px var(--shadow-dark), inset -2px -2px 6px var(--shadow-light); flex: 0 0 auto; }
    .source-card strong { display: block; font-size: 1rem; }
    .source-card small { color: var(--muted); font-size: 0.82rem; line-height: 1.4; }
    .source-card .arrow { margin-left: auto; color: var(--muted-soft); font-size: 1.1rem; }

    /* Dernière section : scroll vertical normal, sans accroche. */
    .contact-section { min-height: auto; padding: 84px 0 40px; }
    .contact-card { display: grid; grid-template-columns: 0.9fr 1.1fr; gap: 42px; background: var(--card); border-radius: 32px; padding: 42px; box-shadow: var(--shadow-soft); border: 1px solid var(--line); }
    .contact-aside p { color: var(--muted); font-size: 0.94rem; }
    .contact-mail { display: inline-flex; align-items: center; gap: 10px; margin-top: 14px; font-weight: 700; text-decoration: none; color: var(--text); }
    .contact-mail img { width: 24px; height: 24px; }
    .contact-links { display: flex; flex-wrap: wrap; gap: 14px; margin-top: 22px; font-size: 0.85rem; font-weight: 700; }
    .contact-links a { color: var(--accent-deep); text-decoration: none; }
    .contact-links a:hover { text-decoration: underline; }
    .field { margin-bottom: 14px; }
    .field label { display: flex; justify-content: space-between; gap: 10px; font-size: 0.78rem; font-weight: 700; color: var(--muted); margin-bottom: 6px; }
    .field label .opt { color: var(--muted-soft); font-weight: 600; }
    .field input, .field textarea { width: 100%; background: var(--bg); border: 1px solid var(--line); border-radius: 14px; padding: 12px 14px; color: var(--text); outline: none; transition: border-color 0.2s, box-shadow 0.2s; }
    .field input:focus, .field textarea:focus { border-color: var(--accent); box-shadow: 0 0 0 4px rgba(214, 173, 148, 0.18); }
    .field textarea { resize: vertical; min-height: 130px; }
    .field-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .hp { position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden; opacity: 0; }
    .form-note { font-size: 0.74rem; color: var(--muted-soft); margin: 10px 0 0; text-align: center; }
    .form-note a { color: var(--accent-deep); }
    .form-status { min-height: 1.4em; font-size: 0.85rem; font-weight: 700; margin: 12px 0 0; text-align: center; }
    .form-status[data-state="ok"] { color: var(--ok); }
    .form-status[data-state="error"] { color: var(--danger); }
    .btn[disabled] { opacity: 0.65; cursor: progress; transform: none; }

    footer { border-top: 1px solid var(--line); padding: 30px 0 38px; }
    .foot-inner { display: flex; flex-wrap: wrap; align-items: center; gap: 16px; justify-content: space-between; font-size: 0.8rem; color: var(--muted); }
    .foot-links { display: flex; flex-wrap: wrap; gap: 18px; }
    .foot-links a { text-decoration: none; color: var(--muted); font-weight: 600; }
    .foot-links a:hover { color: var(--text); }
    .foot-note { color: var(--muted-soft); }

    @media (max-height: 720px) and (min-width: 961px) {
      .snap { padding-top: 92px; padding-bottom: 34px; }
      .feature p { font-size: 0.84rem; }
      .feature-icon { width: 44px; height: 44px; margin-bottom: 10px; }
      .feature-icon img { width: 26px; height: 26px; }
    }
    @media (max-width: 980px) {
      .nav-links { display: none; }
      .nav-cta .btn.ghost { display: none; }
    }
    @media (max-width: 960px) {
      .snap { min-height: 100svh; padding-top: 96px; }
      .hero-inner { grid-template-columns: 1fr; gap: 28px; }
      .hero-art { min-height: 340px; max-width: 520px; margin: 0 auto; width: 100%; }
      .features-grid { grid-template-columns: repeat(2, 1fr); }
      .contact-card { grid-template-columns: 1fr; gap: 30px; padding: 30px; }
    }
    @media (max-width: 760px) {
      .hero { padding-top: 96px; }
      .field-row { grid-template-columns: 1fr; }
      .scroll-cue { display: none; }
      .section-head.row { flex-direction: column; align-items: flex-start; }
      .rail-controls { padding-bottom: 0; }
    }
    @media (max-width: 560px) {
      .wrap { width: calc(100% - 28px); }
      .features-grid { grid-template-columns: 1fr 1fr; gap: 12px; }
      .feature { padding: 16px; }
      .feature p { display: none; }
      .float-card.budget, .float-card.weather { display: none; }
      .nav-inner { height: 66px; gap: 8px; }
      .nav-cta .btn { display: none; }
      .theme-switch { padding: 4px; }
      .swatch { width: 16px; height: 16px; }
      .lang-switch a { min-width: 30px; padding: 4px 7px; }
      .contact-card { padding: 22px; border-radius: 24px; }
      .cta-row .btn { width: 100%; }
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      .float-card { animation: none; }
      * { transition-duration: 0.01ms !important; }
    }
  `;

  const body = `
  <header class="nav">
    <div class="wrap nav-inner">
      <a class="brand" href="/">
        <img src="/uploads/icon.png" alt="" width="40" height="40">
        Zatyshok
      </a>
      <nav class="nav-links" aria-label="${fr ? "Navigation principale" : "Main navigation"}">
        <a href="#features">${t.navFeatures}</a>
        <a href="#apercu">${t.navPreview}</a>
        <a href="#source">${t.navSource}</a>
        <a href="#contact">${t.navContact}</a>
      </nav>
      <div class="nav-cta">
        <div class="switch lang-switch" role="group" aria-label="${t.langLabel}">
          <a href="${switchLang("fr")}" hreflang="fr" lang="fr" class="${fr ? "active" : ""}" aria-current="${fr ? "true" : "false"}">FR</a>
          <a href="${switchLang("en")}" hreflang="en" lang="en" class="${fr ? "" : "active"}" aria-current="${fr ? "false" : "true"}">EN</a>
        </div>
        ${renderThemeSwitch(lang, theme)}
        <a class="btn ghost small" href="${SITE.github}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
        <a class="btn primary small" href="${downloadUrl}">${t.download}</a>
      </div>
    </div>
  </header>

  <main>
    <section class="snap hero" id="top">
      <div class="wrap hero-inner">
        <div class="hero-copy">
          <span class="pill"><span class="dot"></span>${versionPill}</span>
          <h1>${t.heroTitle}</h1>
          <p class="lede">${t.heroText}</p>
          <div class="cta-row">
            <a class="btn primary" href="${downloadUrl}">${t.heroCta}</a>
            <a class="btn ghost" href="${SITE.github}" target="_blank" rel="noopener noreferrer">${t.heroSecondary} ↗</a>
          </div>
          <p class="micro">${t.heroNote}</p>
          <ul class="chips">
            ${t.heroChips.map((chip) => `<li>${chip}</li>`).join("")}
          </ul>
        </div>
        <div class="hero-art" aria-hidden="true">
          <div class="art-ring"></div>
          <div class="app-tile">
            <img src="/uploads/icon.png" alt="" width="108" height="108">
            <strong>Zatyshok</strong>
            <span>${t.heroNote}</span>
          </div>
          <div class="float-card cal">
            <img src="${ICONS.planner}" alt="" width="28" height="28">
            <div><b>${t.today}</b><span>${t.morning}</span></div>
          </div>
          <div class="float-card mood">
            <img src="${ICONS.mood}" alt="" width="28" height="28">
            <div><b>${t.moodLabel}</b><span>${t.moodValue}</span></div>
          </div>
          <div class="float-card budget">
            <img src="${ICONS.budget}" alt="" width="28" height="28">
            <div><b>${t.budgetLabel}</b><span>${t.budgetValue}</span></div>
          </div>
          <div class="float-card weather">
            <img src="${ICONS.weather}" alt="" width="28" height="28">
            <div><b>${t.weatherLabel}</b><span>${t.weatherValue}</span></div>
          </div>
        </div>
      </div>
      <a class="scroll-cue" href="#features">${t.scrollCue}</a>
    </section>

    <section class="snap" id="features">
      <div class="wrap">
        <div class="section-head">
          <span class="eyebrow">${t.featuresEyebrow}</span>
          <h2>${t.featuresTitle}</h2>
          <p>${t.featuresText}</p>
        </div>
        <div class="features-grid">
          ${t.features.map(renderFeature).join("")}
        </div>
      </div>
    </section>

    <section class="snap" id="apercu">
      <div class="wrap">
        <div class="section-head row">
          <div>
            <span class="eyebrow">${t.previewEyebrow}</span>
            <h2>${t.previewTitle}</h2>
            <p class="lede-soft">${t.previewText}</p>
          </div>
        </div>
        <div class="rail preview-rail" id="preview-rail">
          <figure class="preview-shot">
              <div class="shot-frame">
                <img src="${PREVIEW_IMAGE}" alt="${escapeHtml(t.screenshotAlt)}" loading="lazy" width="1591" height="1943">
              </div>
              <figcaption class="shot-caption">${t.previewCaption}</figcaption>
            </figure>
          <div class="preview-copy">
            <ul class="bullets">
              ${t.previewBullets.map((item) => `<li>${item}</li>`).join("")}
            </ul>
          </div>
        </div>
        <span class="rail-hint">${t.previewHint}</span>
      </div>
    </section>

    <section class="snap" id="source">
      <div class="wrap">
        <div class="section-head row">
          <div>
            <span class="eyebrow">${t.sourceEyebrow}</span>
            <h2>${t.sourceTitle}</h2>
            <p>${t.sourceText}</p>
          </div>
          <div class="rail-controls">
            <button type="button" class="rail-btn" data-rail="source-rail" data-dir="-1" aria-label="${t.railPrev}">‹</button>
            <button type="button" class="rail-btn" data-rail="source-rail" data-dir="1" aria-label="${t.railNext}">›</button>
          </div>
        </div>
        <div class="rail source-rail" id="source-rail">
          ${t.sourceCards.map(renderSourceCard).join("")}
        </div>
        <span class="rail-hint">${t.sourceHint}</span>
      </div>
    </section>

    <section class="contact-section" id="contact">
      <div class="wrap">
        <div class="contact-card">
          <div class="contact-aside">
            <span class="eyebrow">${t.contactEyebrow}</span>
            <h2>${t.contactTitle}</h2>
            <p>${t.contactText}</p>
            <a class="contact-mail" href="mailto:${SITE.email}">
              <img src="${ICONS.mail}" alt="" width="24" height="24">
              ${SITE.email}
            </a>
            <div class="contact-links">
              <a href="${SITE.issues}" target="_blank" rel="noopener noreferrer">${t.sourceCards[3].title} ↗</a>
              <a href="/legal/privacy">${t.privacy}</a>
              <a href="/legal/terms">${t.terms}</a>
            </div>
          </div>
          <form id="contact-form" novalidate>
            <div class="field-row">
              <div class="field">
                <label for="contact-name">${t.name}</label>
                <input id="contact-name" name="name" required minlength="2" maxlength="80" autocomplete="name" placeholder="${escapeHtml(t.namePlaceholder)}">
              </div>
              <div class="field">
                <label for="contact-email">${t.email}</label>
                <input id="contact-email" name="email" type="email" required maxlength="160" autocomplete="email" placeholder="${escapeHtml(t.emailPlaceholder)}">
              </div>
            </div>
            <div class="field">
              <label for="contact-subject">${t.subject} <span class="opt">${t.optional}</span></label>
              <input id="contact-subject" name="subject" maxlength="120" placeholder="${escapeHtml(t.subjectPlaceholder)}">
            </div>
            <div class="field">
              <label for="contact-message">${t.message}</label>
              <textarea id="contact-message" name="message" required minlength="10" maxlength="4000" rows="5" placeholder="${escapeHtml(t.messagePlaceholder)}"></textarea>
            </div>
            <div class="hp" aria-hidden="true">
              <label for="contact-website">Website</label>
              <input id="contact-website" name="website" tabindex="-1" autocomplete="off">
            </div>
            <button class="btn primary full" type="submit" id="contact-submit">${t.send}</button>
            <p class="form-note">${t.contactNote}</p>
            <p class="form-status" id="contact-status" role="status" aria-live="polite"></p>
          </form>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="wrap foot-inner">
      <span>© 2026 Zatyshok · ${SITE.author} · ${t.footerRights}</span>
      <div class="foot-links">
        <a href="${SITE.github}" target="_blank" rel="noopener noreferrer">GitHub</a>
        <a href="${SITE.gitea}" target="_blank" rel="noopener noreferrer">Gitea</a>
        <a href="mailto:${SITE.email}">Email</a>
        <a href="/legal/privacy">${t.privacy}</a>
        <a href="/legal/terms">${t.terms}</a>
        <a href="?lang=${fr ? "en" : "fr"}" hreflang="${fr ? "en" : "fr"}">${fr ? "English" : "Français"}</a>
      </div>
      <span class="foot-note">${t.footerNote}</span>
    </div>
  </footer>`;

  const scripts = `
    (function () {
      var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      // Thème : changement immédiat, cookie pour les prochaines visites.
      Array.prototype.forEach.call(
        document.querySelectorAll(".theme-switch a[data-theme-id]"),
        function (link) {
          link.addEventListener("click", function (event) {
            event.preventDefault();
            var next = link.getAttribute("data-theme-id");
            document.documentElement.setAttribute("data-theme", next);
            document.cookie =
              "zatyshok_theme=" + next + ";path=/;max-age=31536000;samesite=lax";
            Array.prototype.forEach.call(
              document.querySelectorAll(".theme-switch a[data-theme-id]"),
              function (item) {
                item.classList.toggle("active", item === link);
                item.setAttribute("aria-current", item === link ? "true" : "false");
              }
            );
          });
        }
      );

      // Rails : flèches, glisser à la souris, molette horizontale (shift).
      Array.prototype.forEach.call(document.querySelectorAll(".rail-btn"), function (button) {
        button.addEventListener("click", function () {
          var rail = document.getElementById(button.getAttribute("data-rail"));
          if (!rail) return;
          var direction = Number(button.getAttribute("data-dir")) || 1;
          rail.scrollBy({
            left: direction * Math.round(rail.clientWidth * 0.82),
            behavior: reduced ? "auto" : "smooth"
          });
        });
      });

      Array.prototype.forEach.call(document.querySelectorAll(".rail"), function (rail) {
        var down = false;
        var startX = 0;
        var startLeft = 0;
        rail.addEventListener("pointerdown", function (event) {
          if (event.pointerType === "touch") return;
          down = true;
          startX = event.clientX;
          startLeft = rail.scrollLeft;
          rail.setPointerCapture(event.pointerId);
        });
        rail.addEventListener("pointermove", function (event) {
          if (!down) return;
          rail.scrollLeft = startLeft - (event.clientX - startX);
        });
        var stop = function () { down = false; };
        rail.addEventListener("pointerup", stop);
        rail.addEventListener("pointercancel", stop);
      });

      // L'indice « glisse vers la droite » ne s'affiche que si le rail déborde.
      var syncRailHints = function () {
        Array.prototype.forEach.call(document.querySelectorAll(".rail"), function (rail) {
          var section = rail.closest("section");
          var hint = section && section.querySelector(".rail-hint");
          if (hint) {
            hint.style.display = rail.scrollWidth > rail.clientWidth + 4 ? "" : "none";
          }
        });
      };
      syncRailHints();
      window.addEventListener("resize", syncRailHints);

      // Molette : un cran = une section (la dernière section garde un scroll normal).
      var sections = Array.prototype.slice.call(
        document.querySelectorAll("main > section.snap")
      );
      var contact = document.getElementById("contact");
      var targets = contact ? sections.concat([contact]) : sections;
      var animating = false;

      var currentIndex = function () {
        var y = window.scrollY + 4;
        var best = 0;
        for (var i = 0; i < targets.length; i += 1) {
          if (targets[i].offsetTop <= y) best = i;
        }
        return best;
      };

      var goTo = function (element) {
        if (!element) return;
        animating = true;
        element.scrollIntoView({
          behavior: reduced ? "auto" : "smooth",
          block: "start"
        });
        window.setTimeout(function () { animating = false; }, reduced ? 50 : 720);
      };

      var step = function (direction) {
        var index = currentIndex();
        var next = Math.max(0, Math.min(targets.length - 1, index + direction));
        if (next !== index) goTo(targets[next]);
      };

      var atContact = function () {
        return contact ? window.scrollY >= contact.offsetTop - 4 : false;
      };

      // Section en cours (hors contact).
      var sectionAt = function () {
        var y = window.scrollY + 4;
        var best = null;
        for (var i = 0; i < sections.length; i += 1) {
          if (sections[i].offsetTop <= y) best = sections[i];
        }
        return best;
      };

      // Une section plus haute que l'écran garde un scroll vertical natif :
      // on ne saute qu'une fois son haut (vers le haut) ou son bas (vers le bas) atteint.
      var scrollsInside = function (section, direction) {
        if (!section) return false;
        if (section.offsetHeight <= window.innerHeight + 4) return false;
        var top = section.offsetTop;
        var bottom = top + section.offsetHeight;
        if (direction > 0) {
          return window.scrollY + window.innerHeight < bottom - 4;
        }
        return window.scrollY > top + 4;
      };

      window.addEventListener(
        "wheel",
        function (event) {
          if (event.ctrlKey || Math.abs(event.deltaY) < 4) return;

          var target = event.target;
          var rail = target && target.closest ? target.closest(".rail") : null;
          if (rail && rail.scrollWidth > rail.clientWidth + 4) {
            if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
            if (event.shiftKey) {
              event.preventDefault();
              rail.scrollLeft += event.deltaY;
              return;
            }
          }

          var direction = event.deltaY > 0 ? 1 : -1;

          // Dans la section contact on laisse le scroll vertical natif.
          if (atContact() && window.scrollY > contact.offsetTop + 4) return;
          if (atContact() && direction > 0) return;

          // Sections hautes : scroll vertical natif avant de passer à la suivante.
          if (scrollsInside(sectionAt(), direction)) return;

          event.preventDefault();
          if (animating) return;
          step(direction);
        },
        { passive: false }
      );

      document.addEventListener("keydown", function (event) {
        var tag = (event.target && event.target.tagName) || "";
        tag = tag.toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select" || tag === "button") {
          return;
        }
        if (event.target && event.target.isContentEditable) return;

        var down =
          event.key === "ArrowDown" ||
          event.key === "PageDown" ||
          (event.key === " " && !event.shiftKey);
        var up =
          event.key === "ArrowUp" ||
          event.key === "PageUp" ||
          (event.key === " " && event.shiftKey);
        if (!down && !up) return;
        if (atContact() && window.scrollY > contact.offsetTop + 4) return;

        var direction = down ? 1 : -1;
        if (scrollsInside(sectionAt(), direction)) return;

        event.preventDefault();
        if (!animating) step(direction);
      });

      var form = document.getElementById("contact-form");
      if (!form) return;
      var statusEl = document.getElementById("contact-status");
      var submit = document.getElementById("contact-submit");
      var LABEL = ${JSON.stringify(t.send)};
      var SENDING = ${JSON.stringify(t.sending)};
      var SUCCESS = ${JSON.stringify(t.success)};
      var ERRORS = ${JSON.stringify(t.errors)};

      var setStatus = function (state, text) {
        statusEl.setAttribute("data-state", state);
        statusEl.textContent = text;
      };

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        setStatus("", "");
        var data = new FormData(form);
        var payload = {
          name: data.get("name"),
          email: data.get("email"),
          subject: data.get("subject"),
          message: data.get("message"),
          website: data.get("website")
        };
        submit.disabled = true;
        submit.textContent = SENDING;
        fetch("/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (body) {
            return { ok: res.ok, status: res.status, body: body };
          });
        }).then(function (result) {
          if (result.ok) {
            form.reset();
            setStatus("ok", SUCCESS);
          } else {
            var code = result.body && result.body.error;
            if (result.status === 429) code = "rate_limited";
            setStatus("error", ERRORS[code] || ERRORS.server);
          }
        }).catch(function () {
          setStatus("error", ERRORS.server);
        }).finally(function () {
          submit.disabled = false;
          submit.textContent = LABEL;
        });
      });
    })();
  `;

  return renderPublicDocument({
    lang,
    theme,
    title: fr
      ? "Zatyshok · Ton quotidien, en douceur"
      : "Zatyshok · Your everyday life, softly",
    description: fr
      ? "Application de bureau cozy pour ton calendrier, ton humeur, ton budget, tes notes et ta musique. Synchronisation Google Calendar et Apple Calendar."
      : "A cozy desktop app for your calendar, mood, budget, notes and music. Google Calendar and Apple Calendar sync.",
    styles,
    body,
    scripts,
  });
};

router.get("/", async (req: Request, res: Response) => {
  try {
    const lang = persistLang(req, res);
    const theme = persistTheme(req, res);
    const release = await getLatestReleaseInfo();
    res.send(renderHomePage(lang, theme, release));
  } catch (err) {
    console.error("[HOME PAGE ERROR]", err);
    res.status(500).send("Server error");
  }
});

export default router;
