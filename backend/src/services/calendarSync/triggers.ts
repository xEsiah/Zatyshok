import {
  pullAppleForAll,
  pullGoogleForAll,
  renewWatchChannels,
  sweepAll,
  deduplicateAll,
} from "./orchestrator.js";

const GOOGLE_PULL_MS = 10 * 60 * 1000; // rattrapage Google (fallback du push)
const APPLE_PULL_MS = 5 * 60 * 1000; // CalDAV n'a pas de webhook
const WATCH_RENEW_MS = 24 * 60 * 60 * 1000; // canal Google expire ~7 j
const DEDUP_MS = 15 * 60 * 1000; // dédoublonnage de sécurité

/**
 * Démarre les déclencheurs périodiques du pipeline de synchro.
 * À appeler une seule fois au démarrage du serveur.
 */
export const startSyncTriggers = (): void => {
  console.log("[SYNC] Démarrage des déclencheurs de synchro calendrier");

  setInterval(() => {
    void pullGoogleForAll();
    void sweepAll();
  }, GOOGLE_PULL_MS);

  setInterval(() => {
    void pullAppleForAll();
    void sweepAll();
  }, APPLE_PULL_MS);

  setInterval(() => {
    void renewWatchChannels();
  }, WATCH_RENEW_MS);

  setInterval(() => {
    void deduplicateAll();
  }, DEDUP_MS);

  // Premier passage peu après le boot (les setInterval ne se déclenchent pas
  // avant une période complète).
  setTimeout(() => {
    void pullGoogleForAll();
    void pullAppleForAll();
    void renewWatchChannels();
    void deduplicateAll();
  }, 15_000);
};
