export type PatchLanguage = 'fr' | 'en'

export interface PatchNoteContent {
  title: string
  features: string[]
}

export interface PatchNote {
  version: string
  date: string
  content: Record<PatchLanguage, PatchNoteContent>
}

export const PATCH_NOTES: PatchNote[] = [
  {
    version: '2.4.2',
    date: '09-12-2026',
    content: {
      fr: {
        title: 'Heure de fin et créneaux précis',
        features: [
          '- Chaque événement ou objectif peut porter une heure de début et une heure de fin précises, synchronisées telles quelles avec Google et Apple.',
          '- Sans heure de fin, le créneau conserve la durée par défaut d\u0027une heure ; les fins après minuit sont gérées automatiquement.',
          '- L\u0027heure s\u0027affiche dans le planning (début–fin) et se modifie directement depuis la vue du jour.',
          '- Les événements « toute la journée » restent des journées entières.'
        ]
      },
      en: {
        title: 'End time and precise slots',
        features: [
          '- Every event or goal can carry an exact start and end time, synced as-is with Google and Apple.',
          '- Without an end time, the slot keeps its one-hour default; overnight end times are handled automatically.',
          '- Times show in the planner (start–end) and can be edited right from the day view.',
          '- All-day events stay whole days.'
        ]
      }
    }
  },
  {
    version: '2.4.1',
    date: '07-12-2026',
    content: {
      fr: {
        title: 'Connexion Google et synchronisation Google Calendar / Apple Calendar',
        features: [
          '- Connexion et création de compte avec Google, avec liaison automatique aux comptes existants par adresse email.',
          '- Synchronisation bidirectionnelle avec Google Calendar : un événement ou un objectif créé dans Zatyshok est ajouté à l\u0027agenda, et inversement.',
          '- Synchronisation bidirectionnelle avec Apple Calendar (iCloud) grâce à un mot de passe spécifique à l\u0027application, chiffré côté serveur.',
          '- Nouveaux widgets de connexion dans le tableau de bord, sur le modèle de la météo et de Spotify : choix du calendrier, synchronisation manuelle et état de la connexion.',
          '- Si un accès est révoqué chez Google ou Apple, le widget l\u0027indique et permet de reconnecter le compte sans perdre les données.',
          '- Chaque événement peut porter une heure de début et une heure de fin : elles sont synchronisées telles quelles avec Google et Apple. Sans heure, le moment (matin, après-midi, soir, nuit) fournit un créneau par défaut.',
          '- Les notes restent privées : seuls les événements et les objectifs sont synchronisés.',
          '- Les événements « toute la journée » restent des journées entières (sans créneau horaire) dans Zatyshok, Google et Apple, et peuvent être marqués comme tels à la création.'
        ]
      },
      en: {
        title: 'Google sign-in and Google Calendar / Apple Calendar sync',
        features: [
          '- Sign in and create an account with Google, with automatic linking to existing accounts by email address.',
          '- Two-way sync with Google Calendar: an event or goal created in Zatyshok is added to the calendar, and vice versa.',
          '- Two-way sync with Apple Calendar (iCloud) using an app-specific password, encrypted server-side.',
          '- New connection widgets on the dashboard, modeled on weather and Spotify: calendar selection, manual sync and connection status.',
          '- If access is revoked on Google or Apple, the widget reports it and lets you reconnect without losing data.',
          '- Every event can carry a start and an end time, synced as-is with Google and Apple. Without one, the moment (morning, afternoon, evening, night) supplies a default slot.',
          '- Notes stay private: only events and goals are synced.',
          '- All-day events stay whole-day (no time slot) in Zatyshok, Google and Apple, and can be marked as such when creating an entry.'
        ]
      }
    }
  },
  {
    version: '2.3.0',
    date: '10-11-2026',
    content: {
      fr: {
        title: 'Icônes Liquid Glass et corrections des post-its',
        features: [
          '- Les emojis sont remplacés par des icônes Liquid Glass d\u0027Icons8, embarquées dans l\u0027application (aucun chargement externe).',
          '- Icônes colorées, agrandies et entourées d\u0027un léger contour adapté au thème pour rester lisibles partout.',
          '- Texte des post-its lisible en mode édition sur les thèmes sombres.',
          '- La molette de la souris fait défiler la bande de post-its horizontalement.'
        ]
      },
      en: {
        title: 'Liquid Glass icons and post-it fixes',
        features: [
          '- Every emoji is now a bundled Icons8 Liquid Glass icon shipped with the app (no external loading).',
          '- Icons are colored, slightly larger and outlined per theme so they stay legible everywhere.',
          '- Post-it text stays readable while editing on dark themes.',
          '- The mouse wheel now scrolls the post-it strip horizontally.'
        ]
      }
    }
  },
  {
    version: '2.2.4',
    date: '09-11-2026',
    content: {
      fr: {
        title: 'Mises à jour et notes multilingues',
        features: [
          '- Mise à jour des dépendances de l\u0027application (frontend, backend et GitHub Actions).',
          '- Les notes de version sont maintenant disponibles en français et en anglais.'
        ]
      },
      en: {
        title: 'Updates and multilingual patch notes',
        features: [
          '- Updated the application dependencies (frontend, backend and GitHub Actions).',
          '- Release notes are now available in French and English.'
        ]
      }
    }
  },
  {
    version: '2.2.3',
    date: '06-10-2026',
    content: {
      fr: {
        title: 'Corrections de bugs',
        features: [
          '- Correction sur la sélection du type d\u0027événements et de la récurrence.',
          '- Mise à jour des dépendances de l\u0027application'
        ]
      },
      en: {
        title: 'Bug fixes',
        features: [
          '- Fixed the selection of the event type and recurrence.',
          '- Updated the application dependencies'
        ]
      }
    }
  },
  {
    version: '2.2.1',
    date: '25-09-2026',
    content: {
      fr: {
        title: 'Notes vocales et changelogs',
        features: [
          '- Toutes les entrées du calendrier peuvent maintenant être audio.',
          '- Ajout de cette section « changelogs » pour offrir un résumé des changements.',
          '- Refactorisation du projet afin d\u0027offrir une meilleure cohérence visuelle dans l\u0027application.'
        ]
      },
      en: {
        title: 'Voice notes and changelogs',
        features: [
          '- Every calendar entry can now be an audio recording.',
          '- Added this changelog section to summarize changes.',
          '- Refactored the project for a more consistent visual experience in the app.'
        ]
      }
    }
  }
]

export const getPatchLanguage = (role: string): PatchLanguage => (role.endsWith('FR') ? 'fr' : 'en')

export const isVersionNewer = (a: string, b: string): boolean => {
  const pa = a
    .replace(/^v/, '')
    .split('.')
    .map((n) => Number(n))
  const pb = b
    .replace(/^v/, '')
    .split('.')
    .map((n) => Number(n))
  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0)
    if (diff !== 0) return diff > 0
  }
  return false
}
