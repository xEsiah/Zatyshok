import crypto from "crypto";
import db from "../../config/db.js";
import { isSyncedCategory } from "./constants.js";
import { ruleToRRULE } from "./recurrence.js";
import {
  googleDeleteEvent,
  googleGetNextSyncToken,
  googleInsertEvent,
  googleListEvents,
  googleSetupWatch,
  googleStopWatch,
  googleUpdateEvent,
  revokeGoogleToken,
} from "./googleClient.js";
import {
  AppleDavClient,
  decryptAppleSecret,
  fetchObjectEtag,
  getAppleCalendar,
  makeAppleClient,
  parseIcalEvent,
} from "./appleClient.js";
import {
  ZEntry,
  ZEntryPatch,
  entryToGoogleEvent,
  entryToIcal,
  googleEventToEntry,
  icalToEntry,
} from "./transform.js";
import { isTodayOrFuture } from "./timeParser.js";

/* ------------------------------------------------------------------ */
/* Verrou par utilisateur : une seule exécution du pipeline à la fois  */
/* ------------------------------------------------------------------ */

const locks = new Map<number, Promise<unknown>>();

const withLock = <T>(userId: number, fn: () => Promise<T>): Promise<T> => {
  const prev = locks.get(userId) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(userId, next);
  return next.finally(() => {
    if (locks.get(userId) === next) locks.delete(userId);
  }) as Promise<T>;
};

const runSafe = (label: string, fn: () => Promise<void>): Promise<void> =>
  fn().catch((err) => console.error(`[SYNC] ${label}:`, err));

const loadUser = async (userId: number): Promise<any> => {
  const [rows]: any = await db.query("SELECT * FROM users WHERE id = ?", [userId]);
  if (!rows.length) throw new Error(`Utilisateur ${userId} introuvable`);
  return rows[0];
};

/** Échec d'authentification (token révoqué, credentials invalidés…). */
const isAuthFailure = (err: any): boolean =>
  Boolean(
    err?.invalidGrant ||
      /invalid_grant|401|403|unauthorized|invalid credentials|authentication failed/i.test(
        String(err?.message ?? err),
      ),
  );

const markProviderError = async (
  userId: number,
  provider: "google" | "apple",
  hasError: boolean,
): Promise<void> => {
  const column = provider === "google" ? "google_auth_error" : "apple_auth_error";
  await db.execute(`UPDATE users SET ${column} = ? WHERE id = ?`, [
    hasError ? 1 : 0,
    userId,
  ]);
};

/** Identifiant d'une entrée locale strictement identique (ou null). */
const findMatchingEntryId = async (userId: number, patch: any): Promise<number | null> => {
  const [rows]: any = await db.query(
    `SELECT id FROM calendar_entries
      WHERE user_id = ? AND text = ? AND date <=> ? AND moment = ?
        AND category = ? AND is_recurring = ? AND recurrence_rule <=> ?
        AND all_day = ? AND start_time <=> ? AND end_time <=> ?
      ORDER BY id LIMIT 1`,
    [
      userId,
      patch.text,
      patch.date,
      patch.moment,
      patch.category,
      patch.is_recurring,
      patch.recurrence_rule,
      patch.all_day,
      patch.start_time,
      patch.end_time,
    ],
  );
  return rows.length ? (rows[0].id as number) : null;
};

/** Relie (ou met à jour) un mapping sans violer l'unicité (zentry_id, provider). */
const linkMap = async (
  userId: number,
  zentryId: number,
  provider: "google" | "apple",
  externalId: string,
  externalHref: string | null,
  etag: string,
): Promise<void> => {
  const [existing]: any = await db.query(
    "SELECT id FROM calendar_sync_map WHERE zentry_id = ? AND provider = ?",
    [zentryId, provider],
  );
  if (existing.length) {
    await db.execute(
      `UPDATE calendar_sync_map
          SET external_id = ?, external_href = ?, etag = ?, last_synced_at = NOW()
        WHERE id = ?`,
      [externalId, externalHref, etag, existing[0].id],
    );
  } else {
    await db.execute(
      `INSERT INTO calendar_sync_map
         (user_id, zentry_id, provider, external_id, external_href, etag)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, zentryId, provider, externalId, externalHref, etag],
    );
  }
};

/* ------------------------------------------------------------------ */
/* PUSH : Zatyshok → fournisseurs                                      */
/* ------------------------------------------------------------------ */

const pushGoogle = async (user: any, entry: ZEntry): Promise<void> => {
  if (!user.google_calendar_id || !user.google_refresh_token) return;

  try {
    const event = entryToGoogleEvent(entry);
    const [maps]: any = await db.query(
      "SELECT * FROM calendar_sync_map WHERE zentry_id = ? AND provider = 'google'",
      [entry.id],
    );

    if (maps.length && maps[0].external_id) {
      try {
        const updated = await googleUpdateEvent(
          user,
          user.google_calendar_id,
          maps[0].external_id,
          event,
        );
        await db.execute(
          "UPDATE calendar_sync_map SET etag = ?, last_synced_at = NOW() WHERE id = ?",
          [updated.etag ?? maps[0].etag, maps[0].id],
        );
        return;
      } catch (err: any) {
        // Événement disparu côté Google → recréation.
        if (!/404|410|notFound/i.test(String(err.message ?? err))) throw err;
      }
    }

    const created = await googleInsertEvent(user, user.google_calendar_id, event);
    if (maps.length) {
      await db.execute(
        "UPDATE calendar_sync_map SET external_id = ?, etag = ?, last_synced_at = NOW() WHERE id = ?",
        [created.id, created.etag ?? "", maps[0].id],
      );
    } else {
      try {
        await db.execute(
          "INSERT INTO calendar_sync_map (user_id, zentry_id, provider, external_id, etag) VALUES (?, ?, 'google', ?, ?)",
          [user.id, entry.id, created.id, created.etag ?? ""],
        );
      } catch (err: any) {
        // Course push route + sweep : le mapping existe déjà, on le rafraîchit.
        if (err?.code !== "ER_DUP_ENTRY") throw err;
        await db.execute(
          "UPDATE calendar_sync_map SET external_id = ?, etag = ?, last_synced_at = NOW() WHERE zentry_id = ? AND provider = 'google'",
          [created.id, created.etag ?? "", entry.id],
        );
      }
    }
  } catch (err: any) {
    if (isAuthFailure(err)) {
      await markProviderError(user.id, "google", true);
      return;
    }
    throw err;
  }
};

const pushAppleInner = async (user: any, entry: ZEntry): Promise<void> => {
  if (!user.apple_calendar_href || !user.apple_username || !user.apple_password_enc) return;

  let password: string;
  let client: AppleDavClient;
  let calendar: any;
  try {
    password = decryptAppleSecret(user.apple_password_enc);
    client = await makeAppleClient(user.apple_username, password);
    calendar = await getAppleCalendar(client, user.apple_calendar_href);
  } catch (err: any) {
    if (isAuthFailure(err)) {
      await markProviderError(user.id, "apple", true);
      return;
    }
    throw err;
  }

  const [maps]: any = await db.query(
    "SELECT * FROM calendar_sync_map WHERE zentry_id = ? AND provider = 'apple'",
    [entry.id],
  );
  const uid =
    maps[0]?.external_id ?? `zatyshok-${entry.id}-${crypto.randomUUID()}@zatyshok`;
  const ical = entryToIcal(entry, uid);

  /** Enregistre (ou met à jour en cas de course route+sweep) le mapping. */
  const upsertMap = async (href: string, etag: string): Promise<void> => {
    if (maps.length) {
      await db.execute(
        "UPDATE calendar_sync_map SET external_id = ?, external_href = ?, etag = ?, last_synced_at = NOW() WHERE id = ?",
        [uid, href, etag, maps[0].id],
      );
    } else {
      try {
        await db.execute(
          "INSERT INTO calendar_sync_map (user_id, zentry_id, provider, external_id, external_href, etag) VALUES (?, ?, 'apple', ?, ?, ?)",
          [user.id, entry.id, uid, href, etag],
        );
      } catch (err: any) {
        if (err?.code !== "ER_DUP_ENTRY") throw err;
        await db.execute(
          "UPDATE calendar_sync_map SET external_href = ?, etag = ?, last_synced_at = NOW() WHERE zentry_id = ? AND provider = 'apple'",
          [href, etag, entry.id],
        );
      }
    }
  };

  if (maps.length && maps[0].external_href) {
    const put = (etag: string) =>
      client.updateCalendarObject({
        calendarObject: { url: maps[0].external_href, etag, data: ical },
      });

    let missing = false;
    let res: Response | undefined;
    try {
      res = await put(maps[0].etag ?? "");
    } catch (err: any) {
      const msg = String(err?.message ?? err);
      if (/404/i.test(msg)) {
        missing = true; // objet disparu → recréation ci-dessous
      } else if (/412|precondition/i.test(msg)) {
        // iCloud renouvelle ses etags après PUT : on force sans If-Match.
        res = await put("");
      } else {
        throw err;
      }
    }

    if (!missing) {
      const etag =
        res?.headers?.get?.("etag")?.replace(/^W\//, "").replace(/^"|"$/g, "") ||
        (await fetchObjectEtag(client, calendar, maps[0].external_href)).replace(/^"|"$/g, "") ||
        maps[0].etag ||
        "";
      await upsertMap(maps[0].external_href, etag);
      return;
    }
  }

  await client.createCalendarObject({
    calendar,
    iCalString: ical,
    filename: `${uid}.ics`,
  });
  const href = new URL(`${uid}.ics`, calendar.url.replace(/\/?$/, "/")).href;
  const etag = (await fetchObjectEtag(client, calendar, href)).replace(/^"|"$/g, "");
  await upsertMap(href, etag);
};

const pushApple = async (user: any, entry: ZEntry): Promise<void> => {
  try {
    await pushAppleInner(user, entry);
  } catch (err: any) {
    if (isAuthFailure(err)) {
      await markProviderError(user.id, "apple", true);
      return;
    }
    throw err;
  }
};

/**
 * Pousse une entrée vers tous les fournisseurs liés. Appelé par les routes
 * CRUD du calendrier (fire-and-forget) et par le sweep de réconciliation.
 *
 * Sérialisé par utilisateur : la route CRUD et le sweep périodique peuvent
 * se chevaucher, et sans verrou chacun verrait « aucun mapping » et créerait
 * un événement externe de son côté — source des doublons.
 */
export const pushEntry = async (userId: number, entry: ZEntry): Promise<void> =>
  withLock(userId, async () => {
    if (!isSyncedCategory(entry.category)) return;
    if (entry.is_recurring && entry.recurrence_rule && !ruleToRRULE(entry.recurrence_rule)) {
      console.warn(`[SYNC] entrée ${entry.id}: récurrence non mappable, poussée ignorée`);
      return;
    }
    const user = await loadUser(userId);
    const jobs: Promise<void>[] = [];
    if (!user.google_auth_error) {
      jobs.push(
        pushGoogle(user, entry).catch((err) =>
          console.error(`[SYNC] push google entry ${entry.id}:`, err),
        ),
      );
    }
    if (!user.apple_auth_error) {
      jobs.push(
        pushApple(user, entry).catch((err) =>
          console.error(`[SYNC] push apple entry ${entry.id}:`, err),
        ),
      );
    }
    await Promise.allSettled(jobs);
  });

/**
 * Rattrape les entrées jamais poussées ou modifiées depuis le dernier push.
 * Les entrées non récurrentes antérieures au lien du fournisseur ne sont pas
 * rétro-poussées ; les récurrentes (anniversaires, etc.) sont poussées même
 * si leur date d'origine est ancienne.
 */
export const sweepForUser = async (userId: number): Promise<void> => {
  const user = await loadUser(userId);

  for (const provider of ["google", "apple"] as const) {
    const linkedAt =
      provider === "google" ? user.google_linked_at : user.apple_linked_at;
    const linked =
      provider === "google"
        ? user.google_calendar_id && user.google_refresh_token
        : user.apple_calendar_href && user.apple_username;
    if (!linked) continue;
    // Accès révoqué : inutile de retenter tant que l'utilisateur n'a pas reconnecté.
    if (provider === "google" ? user.google_auth_error : user.apple_auth_error) continue;

    const [rows]: any = await db.query(
      `SELECT e.* FROM calendar_entries e
       WHERE e.user_id = ?
         AND e.category IN ('event','goal')
         AND (
           NOT EXISTS (SELECT 1 FROM calendar_sync_map m WHERE m.zentry_id = e.id AND m.provider = ?)
           OR EXISTS (
             SELECT 1 FROM calendar_sync_map m2
             WHERE m2.zentry_id = e.id AND m2.provider = ?
               AND (m2.last_synced_at IS NULL OR e.updated_at > m2.last_synced_at)
           )
         )
         AND (
           e.updated_at > COALESCE(?, '1970-01-01 00:00:00')
           OR e.is_recurring = 1
         )`,
      [userId, provider, provider, linkedAt],
    );

    for (const entry of rows) {
      await pushEntry(userId, entry);
    }
  }
};

/** Supprime les objets externes liés à une entrée (à appeler AVANT la suppression). */
export const deleteExternal = async (
  userId: number,
  zentryId: number,
): Promise<void> => {
  const user = await loadUser(userId);
  const [maps]: any = await db.query(
    "SELECT * FROM calendar_sync_map WHERE zentry_id = ?",
    [zentryId],
  );

  for (const m of maps) {
    if (m.provider === "google" && m.external_id && user.google_calendar_id) {
      await googleDeleteEvent(user, user.google_calendar_id, m.external_id).catch(
        async (err) => {
          if (isAuthFailure(err)) return markProviderError(userId, "google", true);
          console.error(`[SYNC] delete google ${m.external_id}:`, err);
        },
      );
    }
    if (m.provider === "apple" && user.apple_username) {
      try {
        const password = decryptAppleSecret(user.apple_password_enc);
        const client = await makeAppleClient(user.apple_username, password);
        const calendar = await getAppleCalendar(client, user.apple_calendar_href);

        let deleted = false;
        if (m.external_href) {
          try {
            // DELETE sans If-Match : iCloud renouvelle les etags après PUT.
            await client.deleteCalendarObject({
              calendarObject: { url: m.external_href, etag: "" },
            });
            deleted = true;
          } catch (err: any) {
            if (!/404|410|403/i.test(String(err?.message ?? err))) throw err;
            // Objet introuvable à cet href (hôte iCloud tournant ?) → repli UID.
          }
        }

        if (!deleted && m.external_id) {
          const objects = await client.fetchCalendarObjects({ calendar });
          const target = objects.find((o) => {
            const parsed = parseIcalEvent(typeof o.data === "string" ? o.data : "");
            return parsed?.uid === m.external_id;
          });
          if (target) {
            await client.deleteCalendarObject({
              calendarObject: { url: target.url, etag: "" },
            });
          }
        }
      } catch (err: any) {
        if (isAuthFailure(err)) {
          await markProviderError(userId, "apple", true);
        } else {
          console.error(`[SYNC] delete apple ${m.external_href}:`, err);
        }
      }
    }
  }
};

/* ------------------------------------------------------------------ */
/* PULL : Google → Zatyshok                                            */
/* ------------------------------------------------------------------ */

const applyGoogleEvent = async (
  user: any,
  item: any,
  minDate?: string | null,
): Promise<{ applied: number; ignored: number }> => {
  const stats = { applied: 0, ignored: 0 };
  const [maps]: any = await db.query(
    "SELECT * FROM calendar_sync_map WHERE provider = 'google' AND external_id = ? AND user_id = ?",
    [item.id, user.id],
  );

  if (item.status === "cancelled") {
    if (maps.length) {
      await db.execute("DELETE FROM calendar_entries WHERE id = ? AND user_id = ?", [
        maps[0].zentry_id,
        user.id,
      ]);
      stats.applied++;
    }
    return stats;
  }

  const patch = googleEventToEntry(item);
  if (!patch) {
    stats.ignored++;
    return stats;
  }
  // Les récurrentes (anniversaires…) gardent une date d'origine ancienne mais
  // projettent des occurrences futures : on les importe malgré le minDate.
  if (minDate && patch.date < minDate && !patch.is_recurring) return stats;

  if (maps.length) {
    const [entries]: any = await db.query("SELECT * FROM calendar_entries WHERE id = ?", [
      maps[0].zentry_id,
    ]);
    if (!entries.length) {
      // Orphelin : l'entrée a disparu côté Zatyshok, on recrée.
      const [r]: any = await db.execute(
        "INSERT INTO calendar_entries (user_id, text, date, moment, category, entry_type, is_recurring, recurrence_rule, all_day, start_time, end_time) VALUES (?, ?, ?, ?, ?, 'text', ?, ?, ?, ?, ?)",
        [user.id, patch.text, patch.date, patch.moment, patch.category, patch.is_recurring, patch.recurrence_rule, patch.all_day, patch.start_time, patch.end_time],
      );
      await db.execute(
        "UPDATE calendar_sync_map SET zentry_id = ? WHERE id = ?",
        [r.insertId, maps[0].id],
      );
      stats.applied++;
      return stats;
    }

    const entry = entries[0];
    if (maps[0].etag && maps[0].etag === item.etag) return stats; // inchangé

    const extUpdated = item.updated ? new Date(item.updated).getTime() : 0;
    const localUpdated = entry.updated_at ? new Date(entry.updated_at).getTime() : 0;
    if (extUpdated > 0 && localUpdated > 0 && extUpdated <= localUpdated + 2000) {
      // Local plus récent ou identique : on rafraîchit seulement l'etag.
      await db.execute("UPDATE calendar_sync_map SET etag = ? WHERE id = ?", [
        item.etag ?? "",
        maps[0].id,
      ]);
      return stats;
    }

    await db.execute(
      "UPDATE calendar_entries SET text = ?, date = ?, moment = ?, category = ?, is_recurring = ?, recurrence_rule = ?, all_day = ?, start_time = ?, end_time = ? WHERE id = ?",
      [patch.text, patch.date, patch.moment, patch.category, patch.is_recurring, patch.recurrence_rule, patch.all_day, patch.start_time, patch.end_time, entry.id],
    );
    await db.execute("UPDATE calendar_sync_map SET etag = ?, last_synced_at = NOW() WHERE id = ?", [
      item.etag ?? "",
      maps[0].id,
    ]);
    stats.applied++;
    return stats;
  }

  // Nouvel événement externe : on vérifie d'abord si une entrée identique
  // existe déjà (re-connexion après purge des mappings) pour la relier au
  // lieu d'en créer un doublon.
  const existingId = await findMatchingEntryId(user.id, patch);
  if (existingId !== null) {
    await linkMap(user.id, existingId, "google", item.id, null, item.etag ?? "");
    stats.applied++;
    return stats;
  }

  const [r]: any = await db.execute(
    "INSERT INTO calendar_entries (user_id, text, date, moment, category, entry_type, is_recurring, recurrence_rule, all_day, start_time, end_time) VALUES (?, ?, ?, ?, ?, 'text', ?, ?, ?, ?, ?)",
    [user.id, patch.text, patch.date, patch.moment, patch.category, patch.is_recurring, patch.recurrence_rule, patch.all_day, patch.start_time, patch.end_time],
  );
  await db.execute(
    "INSERT INTO calendar_sync_map (user_id, zentry_id, provider, external_id, etag) VALUES (?, ?, 'google', ?, ?)",
    [user.id, r.insertId, item.id, item.etag ?? ""],
  );
  stats.applied++;
  return stats;
};

export const pullGoogleForUser = async (userId: number): Promise<void> => {
  await withLock(userId, async () => {
    const user = await loadUser(userId);
    if (!user.google_calendar_id || !user.google_refresh_token) return;

    let items: any[] = [];
    try {
      items = await googleListEvents(user, user.google_calendar_id, {
        syncToken: user.google_sync_token,
      });
    } catch (err: any) {
      if (err.gone) {
        // Sync token révoqué (410) → synchronisation complète.
        await db.execute(
          "UPDATE users SET google_sync_token = NULL WHERE id = ?",
          [userId],
        );
        items = await googleListEvents(user, user.google_calendar_id, {});
      } else if (isAuthFailure(err)) {
        // Refresh token révoqué côté Google : on marque et on s'arrête.
        await markProviderError(userId, "google", true);
        console.warn("[SYNC] Google : accès révoqué, reconnexion nécessaire");
        return;
      } else {
        throw err;
      }
    }

    for (const item of items) {
      await applyGoogleEvent(user, item).catch((err) =>
        console.error(`[SYNC] apply google ${item.id}:`, err),
      );
    }

    await markProviderError(userId, "google", false);

    if (!user.google_sync_token) {
      const token = await googleGetNextSyncToken(user, user.google_calendar_id).catch(
        () => null,
      );
      if (token) {
        await db.execute("UPDATE users SET google_sync_token = ? WHERE id = ?", [
          token,
          userId,
        ]);
      }
    }
  });
};

/** Synchronisation initiale Google : événements à partir d'aujourd'hui + watch. */
export const initialGoogleSync = async (userId: number): Promise<void> => {
  await withLock(userId, async () => {
    const user = await loadUser(userId);
    if (!user.google_calendar_id) return;

    const today = new Date().toISOString().slice(0, 10);
    const items = await googleListEvents(user, user.google_calendar_id, {});
    for (const item of items) {
      await applyGoogleEvent(user, item, today).catch((err) =>
        console.error(`[SYNC] import google ${item.id}:`, err),
      );
    }

    const token = await googleGetNextSyncToken(user, user.google_calendar_id).catch(
      () => null,
    );
    if (token) {
      await db.execute("UPDATE users SET google_sync_token = ? WHERE id = ?", [
        token,
        userId,
      ]);
    }
    await googleSetupWatch(user).catch((err) =>
      console.error("[SYNC] setup watch:", err),
    );
  });
};

/* ------------------------------------------------------------------ */
/* PULL : Apple → Zatyshok                                             */
/* ------------------------------------------------------------------ */

const applyAppleObject = async (
  user: any,
  obj: { url: string; etag?: string | null; data?: unknown },
  minDate?: string | null,
): Promise<{ applied: number; ignored: number }> => {
  const stats = { applied: 0, ignored: 0 };
  const parsed = parseIcalEvent(typeof obj.data === "string" ? obj.data : "");
  if (!parsed) {
    stats.ignored++;
    return stats;
  }

  // iCloud peut changer d'hôte (pXX) entre sessions : on matche par UID
  // (stable) d'abord, puis par href.
  const [maps]: any = await db.query(
    `SELECT * FROM calendar_sync_map
     WHERE provider = 'apple' AND user_id = ?
       AND ((external_id IS NOT NULL AND external_id <> '' AND external_id = ?)
            OR external_href = ?)`,
    [user.id, parsed.uid ?? "", obj.url],
  );

  if (parsed.status === "CANCELLED") {
    if (maps.length) {
      await db.execute("DELETE FROM calendar_entries WHERE id = ? AND user_id = ?", [
        maps[0].zentry_id,
        user.id,
      ]);
      stats.applied++;
    }
    return stats;
  }

  const patch = icalToEntry(parsed);
  if (!patch) {
    stats.ignored++;
    return stats;
  }
  // Les récurrentes (anniversaires…) gardent une date d'origine ancienne mais
  // projettent des occurrences futures : on les importe malgré le minDate.
  if (minDate && patch.date < minDate && !patch.is_recurring) return stats;

  const uid = parsed.uid ?? "";
  const etag = (obj.etag ?? "").replace(/^"|"$/g, "");

  if (maps.length) {
    const storedEtag = (maps[0].etag ?? "").replace(/^"|"$/g, "");
    if (storedEtag && storedEtag === etag) {
      // Rien à faire, sauf si l'hôte iCloud a tourné : on rafraîchit le href.
      if ((maps[0].external_href ?? "") !== obj.url) {
        await db.execute("UPDATE calendar_sync_map SET external_href = ? WHERE id = ?", [
          obj.url,
          maps[0].id,
        ]);
      }
      return stats; // inchangé
    }

    const [entries]: any = await db.query("SELECT * FROM calendar_entries WHERE id = ?", [
      maps[0].zentry_id,
    ]);
    if (!entries.length) {
      const [r]: any = await db.execute(
        "INSERT INTO calendar_entries (user_id, text, date, moment, category, entry_type, is_recurring, recurrence_rule, all_day, start_time, end_time) VALUES (?, ?, ?, ?, ?, 'text', ?, ?, ?, ?, ?)",
        [user.id, patch.text, patch.date, patch.moment, patch.category, patch.is_recurring, patch.recurrence_rule, patch.all_day, patch.start_time, patch.end_time],
      );
      await db.execute(
        "UPDATE calendar_sync_map SET zentry_id = ?, etag = ?, external_href = ? WHERE id = ?",
        [r.insertId, etag, obj.url, maps[0].id],
      );
      stats.applied++;
      return stats;
    }

    await db.execute(
      "UPDATE calendar_entries SET text = ?, date = ?, moment = ?, category = ?, is_recurring = ?, recurrence_rule = ?, all_day = ?, start_time = ?, end_time = ? WHERE id = ?",
      [patch.text, patch.date, patch.moment, patch.category, patch.is_recurring, patch.recurrence_rule, patch.all_day, patch.start_time, patch.end_time, entries[0].id],
    );
    await db.execute(
      "UPDATE calendar_sync_map SET etag = ?, external_id = ?, external_href = ?, last_synced_at = NOW() WHERE id = ?",
      [etag, uid, obj.url, maps[0].id],
    );
    stats.applied++;
    return stats;
  }

  // Objet externe inconnu : on relie une entrée identique existante
  // (re-connexion) au lieu d'en créer un doublon.
  const existingId = await findMatchingEntryId(user.id, patch);
  if (existingId !== null) {
    await linkMap(user.id, existingId, "apple", uid, obj.url, etag);
    stats.applied++;
    return stats;
  }

  const [r]: any = await db.execute(
    "INSERT INTO calendar_entries (user_id, text, date, moment, category, entry_type, is_recurring, recurrence_rule, all_day, start_time, end_time) VALUES (?, ?, ?, ?, ?, 'text', ?, ?, ?, ?, ?)",
    [user.id, patch.text, patch.date, patch.moment, patch.category, patch.is_recurring, patch.recurrence_rule, patch.all_day, patch.start_time, patch.end_time],
  );
  await db.execute(
    "INSERT INTO calendar_sync_map (user_id, zentry_id, provider, external_id, external_href, etag) VALUES (?, ?, 'apple', ?, ?, ?)",
    [user.id, r.insertId, uid, obj.url, etag],
  );
  stats.applied++;
  return stats;
};

export const pullAppleForUser = async (userId: number): Promise<void> => {
  await withLock(userId, async () => {
    const user = await loadUser(userId);
    if (!user.apple_calendar_href || !user.apple_username || !user.apple_password_enc)
      return;

    const password = decryptAppleSecret(user.apple_password_enc);

    const from = new Date();
    from.setFullYear(from.getFullYear() - 2);
    const to = new Date();
    to.setFullYear(to.getFullYear() + 5);

    let objects: any[] = [];
    try {
      const client = await makeAppleClient(user.apple_username, password);
      const calendar = await getAppleCalendar(client, user.apple_calendar_href);
      objects = await client.fetchCalendarObjects({
        calendar,
        timeRange: { start: from.toISOString(), end: to.toISOString() },
      });
    } catch (err: any) {
      if (isAuthFailure(err)) {
        // Mot de passe spécifique révoqué côté Apple : on marque et on s'arrête.
        await markProviderError(userId, "apple", true);
        console.warn("[SYNC] Apple : accès révoqué, reconnexion nécessaire");
        return;
      }
      throw err;
    }

    await markProviderError(userId, "apple", false);

    const seen = new Set<string>();
    for (const obj of objects) {
      seen.add(obj.url);
      await applyAppleObject(user, obj).catch((err) =>
        console.error(`[SYNC] apply apple ${obj.url}:`, err),
      );
    }

    // Réconciliation des suppressions : objet absent côté iCloud + entrée
    // encore dans la fenêtre → suppression côté Zatyshok.
    // Sécurité : une réponse vide/partielle ne doit pas vider le calendrier.
    if (objects.length === 0) return;
    const windowStart = from.toISOString().slice(0, 10);
    const windowEnd = to.toISOString().slice(0, 10);
    const [maps]: any = await db.query(
      `SELECT m.*, e.date FROM calendar_sync_map m
       LEFT JOIN calendar_entries e ON e.id = m.zentry_id
       WHERE m.provider = 'apple' AND m.user_id = ?`,
      [userId],
    );
    for (const m of maps) {
      if (seen.has(m.external_href)) continue;
      if (!m.date || m.date < windowStart || m.date > windowEnd) continue;
      await db.execute("DELETE FROM calendar_entries WHERE id = ? AND user_id = ?", [
        m.zentry_id,
        userId,
      ]);
    }
  });
};

/** Synchronisation initiale Apple : événements à partir d'aujourd'hui. */
export const initialAppleSync = async (userId: number): Promise<void> => {
  await withLock(userId, async () => {
    const user = await loadUser(userId);
    if (!user.apple_calendar_href || !user.apple_username || !user.apple_password_enc)
      return;

    const password = decryptAppleSecret(user.apple_password_enc);
    const client = await makeAppleClient(user.apple_username, password);
    const calendar = await getAppleCalendar(client, user.apple_calendar_href);

    const today = new Date().toISOString().slice(0, 10);
    const to = new Date();
    to.setFullYear(to.getFullYear() + 5);

    const objects = await client.fetchCalendarObjects({
      calendar,
      timeRange: { start: new Date().toISOString(), end: to.toISOString() },
    });
    for (const obj of objects) {
      await applyAppleObject(user, obj, today).catch((err) =>
        console.error(`[SYNC] import apple ${obj.url}:`, err),
      );
    }
  });
};

/* ------------------------------------------------------------------ */
/* Déconnexions                                                        */
/* ------------------------------------------------------------------ */

export const disconnectGoogle = async (userId: number): Promise<void> => {
  const user = await loadUser(userId);
  if (user.google_refresh_token) {
    await googleStopWatch(user);
    await revokeGoogleToken(user.google_refresh_token);
  }
  await db.execute(
    `UPDATE users SET google_sub = NULL, google_access_token = NULL, google_refresh_token = NULL,
     google_calendar_id = NULL, google_calendar_name = NULL, google_sync_token = NULL,
     google_channel_id = NULL, google_channel_expiry = NULL, google_linked_at = NULL,
     google_auth_error = 0
     WHERE id = ?`,
    [userId],
  );
  await db.execute("DELETE FROM calendar_sync_map WHERE provider = 'google' AND user_id = ?", [
    userId,
  ]);
};

export const disconnectApple = async (userId: number): Promise<void> => {
  await db.execute(
    `UPDATE users SET apple_username = NULL, apple_password_enc = NULL,
     apple_calendar_href = NULL, apple_calendar_name = NULL, apple_linked_at = NULL,
     apple_auth_error = 0
     WHERE id = ?`,
    [userId],
  );
  await db.execute("DELETE FROM calendar_sync_map WHERE provider = 'apple' AND user_id = ?", [
    userId,
  ]);
};

/* ------------------------------------------------------------------ */
/* Dernière synchro (statut)                                           */
/* ------------------------------------------------------------------ */

export const providerLastSync = async (
  userId: number,
  provider: "google" | "apple",
): Promise<string | null> => {
  const [rows]: any = await db.query(
    "SELECT MAX(last_synced_at) AS last FROM calendar_sync_map WHERE user_id = ? AND provider = ?",
    [userId, provider],
  );
  return rows[0]?.last ?? null;
};

/* ------------------------------------------------------------------ */
/* Boucles globales (appelées par triggers.ts)                         */
/* ------------------------------------------------------------------ */

export const pullGoogleForAll = async (): Promise<void> => {
  const [rows]: any = await db.query(
    "SELECT id FROM users WHERE google_refresh_token IS NOT NULL AND google_calendar_id IS NOT NULL",
  );
  for (const row of rows) {
    await runSafe(`pull google user ${row.id}`, () => pullGoogleForUser(row.id));
  }
};

export const pullAppleForAll = async (): Promise<void> => {
  const [rows]: any = await db.query(
    "SELECT id FROM users WHERE apple_username IS NOT NULL AND apple_calendar_href IS NOT NULL",
  );
  for (const row of rows) {
    await runSafe(`pull apple user ${row.id}`, () => pullAppleForUser(row.id));
  }
};

export const sweepAll = async (): Promise<void> => {
  const [rows]: any = await db.query(
    `SELECT id FROM users WHERE
       (google_refresh_token IS NOT NULL AND google_calendar_id IS NOT NULL)
       OR (apple_username IS NOT NULL AND apple_calendar_href IS NOT NULL)`,
  );
  for (const row of rows) {
    await runSafe(`sweep user ${row.id}`, () => sweepForUser(row.id));
  }
};

export const renewWatchChannels = async (): Promise<void> => {
  const [rows]: any = await db.query(
    "SELECT id FROM users WHERE google_refresh_token IS NOT NULL AND google_calendar_id IS NOT NULL",
  );
  for (const row of rows) {
    await runSafe(`watch renew user ${row.id}`, async () => {
      const user = await loadUser(row.id);
      const oneDay = 24 * 60 * 60 * 1000;
      const expiry = user.google_channel_expiry
        ? new Date(user.google_channel_expiry).getTime()
        : 0;
      if (!expiry || expiry < Date.now() + oneDay) {
        await googleSetupWatch(user);
      }
    });
  }
};

/* ------------------------------------------------------------------ */
/* Dédoublonnage                                                       */
/* ------------------------------------------------------------------ */

/**
 * Supprime les doublons exacts d'un utilisateur (même intitulé, date,
 * moment, catégorie, récurrence et créneaux) : seule la plus ancienne entrée
 * est conservée, les autres sont retirées ainsi que leurs événements
 * externes liés (Google/Apple). Filet de sécurité périodique contre toute
 * course résiduelle ayant déjà produit des doublons.
 */
export const deduplicateEntriesForUser = async (userId: number): Promise<number> =>
  withLock(userId, async () => {
    const [groups]: any = await db.query(
      `SELECT text, date, moment, category, is_recurring, recurrence_rule,
              all_day, start_time, end_time, COUNT(*) AS c
         FROM calendar_entries
        WHERE user_id = ? AND category IN ('event','goal')
        GROUP BY text, date, moment, category, is_recurring, recurrence_rule,
                 all_day, start_time, end_time
        HAVING c > 1`,
      [userId],
    );

    let removed = 0;
    for (const group of groups) {
      const [rows]: any = await db.query(
        `SELECT id FROM calendar_entries
          WHERE user_id = ? AND category IN ('event','goal')
            AND text = ? AND date <=> ? AND moment = ?
            AND is_recurring = ? AND recurrence_rule <=> ?
            AND all_day = ? AND start_time <=> ? AND end_time <=> ?
          ORDER BY id`,
        [
          userId,
          group.text,
          group.date,
          group.moment,
          group.is_recurring,
          group.recurrence_rule,
          group.all_day,
          group.start_time,
          group.end_time,
        ],
      );

      // La plus ancienne (plus petit id) est conservée.
      for (const dup of rows.slice(1)) {
        await deleteExternal(userId, dup.id).catch((err) =>
          console.error(`[SYNC] dedup external ${dup.id}:`, err),
        );
        await db.execute("DELETE FROM calendar_entries WHERE id = ? AND user_id = ?", [
          dup.id,
          userId,
        ]);
        removed++;
      }
    }
    return removed;
  });

export const deduplicateAll = async (): Promise<void> => {
  const [rows]: any = await db.query(
    `SELECT DISTINCT user_id FROM calendar_entries WHERE category IN ('event','goal')`,
  );
  for (const row of rows) {
    await runSafe(`dedup user ${row.user_id}`, async () => {
      await deduplicateEntriesForUser(row.user_id);
    });
  }
};
