import dotenv from "dotenv";
import { existsSync } from "node:fs";
import path from "path";

/**
 * Charge un fichier .env uniquement s'il existe, en essayant les chemins
 * des deux contextes d'exécution :
 *   - dev hôte : backend/dist -> ../../.env (racine du dépôt) ;
 *   - conteneur Docker : le fichier n'est pas copié, l'environnement vient
 *     de `env_file` du compose, dotenv ne fait rien (silencieux).
 */
const envCandidates = [
  path.resolve(__dirname, "../../.env"),
  path.resolve(process.cwd(), ".env"),
];
for (const candidate of envCandidates) {
  if (existsSync(candidate)) {
    dotenv.config({ path: candidate });
    break;
  }
}

import express from "express";
import cors from "cors";

import authRoutes from "./routes/auth.js";
import calendarRoutes from "./routes/calendar.js";
import moodRoutes from "./routes/moods.js";
import weatherRoutes from "./routes/weather.js";
import spotifyRoutes from "./routes/spotify.js";
import budgetRoutes from "./routes/budget.js";
import userRoutes from "./routes/user.js";
import adminRoutes from "./routes/admin.js";
import contactRoutes from "./routes/contact.js";
import googleRoutes from "./routes/google.js";
import appleRoutes from "./routes/apple.js";
import {
  setupReleaseMonitoring,
  checkAndNotifyNewRelease,
} from "./services/releaseService.js";
import { startSyncTriggers } from "./services/calendarSync/triggers.js";
import pool from "./config/db.js";

const app = express();

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        [
          "http://localhost:3000",
          "http://localhost:5173",
          "http://localhost:5174",
          "https://api-zatyshok.esiah.dev",
          "https://zatyshok.esiah.dev",
        ].includes(origin)
      ) {
        callback(null, true);
      } else {
        callback(new Error("Bloqué par CORS"));
      }
    },
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "x-app-token",
      "x-app-version",
    ],
  }),
);

app.use(express.json());
app.use("/uploads", express.static("uploads"));
app.use("/static", express.static(path.resolve(__dirname, "../public")));

if (process.env.NODE_ENV !== "production") {
  app.get("/dev/check-release", async (req, res) => {
    await checkAndNotifyNewRelease();
    res.json({
      message: "Vérification manuelle lancée.",
    });
  });
}

app.use("/", authRoutes);
app.use("/", contactRoutes);
app.use("/user", userRoutes);
app.use("/calendar", calendarRoutes);
app.use("/moods", moodRoutes);
app.use("/weather", weatherRoutes);
app.use("/spotify", spotifyRoutes);
app.use("/budget", budgetRoutes);
app.use("/admin", adminRoutes);
app.use("/google", googleRoutes);
app.use("/apple", appleRoutes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`Serveur started on port: ${PORT}`);
  setupReleaseMonitoring();
  startSyncTriggers();
});

// Fermer proprement le pool MySQL lors d'un arrêt ou d'un redéploiement,
// sinon MariaDB journalise des "Aborted connection" à chaque restart.
const shutdown = (): void => {
  pool.end();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
