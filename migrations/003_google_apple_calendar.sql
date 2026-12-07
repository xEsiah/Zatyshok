-- 003 : Google (OAuth sign-in + Calendar) & Apple (CalDAV) integration
-- Colonnes OAuth/tokens sur users, table de mapping de synchro,
-- updated_at sur calendar_entries, unicité email.

ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `google_sub` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `google_access_token` VARCHAR(2048) NULL,
  ADD COLUMN IF NOT EXISTS `google_refresh_token` VARCHAR(1024) NULL,
  ADD COLUMN IF NOT EXISTS `google_calendar_id` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `google_calendar_name` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `google_sync_token` VARCHAR(2048) NULL,
  ADD COLUMN IF NOT EXISTS `google_channel_id` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `google_channel_expiry` DATETIME NULL,
  ADD COLUMN IF NOT EXISTS `google_linked_at` DATETIME NULL,
  ADD COLUMN IF NOT EXISTS `apple_username` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `apple_password_enc` TEXT NULL,
  ADD COLUMN IF NOT EXISTS `apple_calendar_href` VARCHAR(1024) NULL,
  ADD COLUMN IF NOT EXISTS `apple_calendar_name` VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS `apple_linked_at` DATETIME NULL;

-- Les comptes créés via Google n'ont pas de mot de passe.
ALTER TABLE `users` MODIFY COLUMN `password` VARCHAR(255) NULL;

-- updated_at est nécessaire à la synchro incrémentale (last-write-wins).
ALTER TABLE `calendar_entries`
  ADD COLUMN IF NOT EXISTS `updated_at` DATETIME NULL DEFAULT current_timestamp() ON UPDATE current_timestamp();

UPDATE `calendar_entries` SET `updated_at` = `created_at` WHERE `updated_at` IS NULL;

-- Registre idempotent des correspondances entrée Zatyshok <-> événement externe.
CREATE TABLE IF NOT EXISTS `calendar_sync_map` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `user_id` INT(11) NOT NULL,
  `zentry_id` INT(11) NOT NULL,
  `provider` ENUM('google','apple') NOT NULL,
  `external_id` VARCHAR(255) DEFAULT NULL,
  `external_href` VARCHAR(1024) DEFAULT NULL,
  `etag` VARCHAR(255) DEFAULT NULL,
  `last_synced_at` DATETIME DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_map_entry_provider` (`zentry_id`,`provider`),
  KEY `idx_map_external` (`provider`,`external_id`),
  KEY `idx_map_user` (`user_id`),
  CONSTRAINT `fk_sync_map_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sync_map_entry` FOREIGN KEY (`zentry_id`) REFERENCES `calendar_entries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- États OAuth éphémères (flux "login" sans session et "link" avec session).
CREATE TABLE IF NOT EXISTS `oauth_states` (
  `state` VARCHAR(255) NOT NULL,
  `purpose` ENUM('login','calendar') NOT NULL,
  `user_id` INT(11) DEFAULT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` DATETIME DEFAULT current_timestamp(),
  PRIMARY KEY (`state`),
  KEY `idx_oauth_states_expiry` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Anti-doublon email : on conserve le compte le plus récent,
-- les emails en double sont NULLifiés (MariaDB autorise plusieurs NULL).
UPDATE `users` u
JOIN (
  SELECT `email`, MAX(`id`) AS `keep_id`
  FROM `users`
  WHERE `email` IS NOT NULL AND `email` <> ''
  GROUP BY `email`
  HAVING COUNT(*) > 1
) d ON u.`email` = d.`email` AND u.`id` <> d.`keep_id`
SET u.`email` = NULL;

CREATE UNIQUE INDEX IF NOT EXISTS `uq_users_email` ON `users` (`email`);
