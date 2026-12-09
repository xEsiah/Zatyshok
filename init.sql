-- zatyshok_db.system_settings definition

CREATE TABLE IF NOT EXISTS `system_settings` (
  `setting_key` varchar(255) NOT NULL,
  `setting_value` text DEFAULT NULL,
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- zatyshok_db.users definition

CREATE TABLE IF NOT EXISTS `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `email` varchar(255) DEFAULT NULL,
  `profile_picture` varchar(255) DEFAULT NULL,
  `password` varchar(255) DEFAULT NULL,
  `isApproved` tinyint(1) DEFAULT 0,
  `role` varchar(20) DEFAULT 'default',
  `spotify_access_token` varchar(512) DEFAULT NULL,
  `spotify_refresh_token` varchar(512) DEFAULT NULL,
  `spotify_state` varchar(255) DEFAULT NULL,
  `reset_token` varchar(255) DEFAULT NULL,
  `reset_token_expiry` datetime DEFAULT NULL,
  `approval_token` varchar(255) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `last_login_at` datetime DEFAULT NULL,
  `last_seen_at` datetime DEFAULT NULL,
  `app_version` varchar(20) DEFAULT NULL,
  `is_admin` tinyint(1) NOT NULL DEFAULT 0,
  `google_sub` varchar(255) DEFAULT NULL,
  `google_access_token` varchar(2048) DEFAULT NULL,
  `google_refresh_token` varchar(1024) DEFAULT NULL,
  `google_calendar_id` varchar(255) DEFAULT NULL,
  `google_calendar_name` varchar(255) DEFAULT NULL,
  `google_sync_token` varchar(2048) DEFAULT NULL,
  `google_channel_id` varchar(255) DEFAULT NULL,
  `google_channel_expiry` datetime DEFAULT NULL,
  `google_linked_at` datetime DEFAULT NULL,
  `google_auth_error` tinyint(1) NOT NULL DEFAULT 0,
  `apple_username` varchar(255) DEFAULT NULL,
  `apple_password_enc` text DEFAULT NULL,
  `apple_calendar_href` varchar(1024) DEFAULT NULL,
  `apple_calendar_name` varchar(255) DEFAULT NULL,
  `apple_linked_at` datetime DEFAULT NULL,
  `apple_auth_error` tinyint(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.login_events definition

CREATE TABLE IF NOT EXISTS `login_events` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `ip` varchar(45) DEFAULT NULL,
  `app_version` varchar(20) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_login_events_user` (`user_id`),
  CONSTRAINT `fk_login_events_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.app_updates definition

CREATE TABLE IF NOT EXISTS `app_updates` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `from_version` varchar(20) DEFAULT NULL,
  `to_version` varchar(20) NOT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_app_updates_user` (`user_id`),
  CONSTRAINT `fk_app_updates_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.admin_audit definition

CREATE TABLE IF NOT EXISTS `admin_audit` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `actor_id` int(11) DEFAULT NULL,
  `action` varchar(50) NOT NULL,
  `target_id` int(11) DEFAULT NULL,
  `detail` varchar(255) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_admin_audit_actor` (`actor_id`),
  CONSTRAINT `fk_admin_audit_actor` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.admin_2fa_codes definition

CREATE TABLE IF NOT EXISTS `admin_2fa_codes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `code_hash` varchar(255) NOT NULL,
  `expires_at` datetime NOT NULL,
  `attempts` tinyint(4) NOT NULL DEFAULT 0,
  `used` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_admin_2fa_user` (`user_id`),
  CONSTRAINT `fk_admin_2fa_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.admin_security_questions definition

CREATE TABLE IF NOT EXISTS `admin_security_questions` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `question_key` varchar(32) NOT NULL,
  `answer_hash` varchar(255) NOT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_sq_user_question` (`user_id`, `question_key`),
  CONSTRAINT `fk_admin_sq_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.budget_categories definition

CREATE TABLE IF NOT EXISTS `budget_categories` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `user_id` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `type` enum('expense','income') NOT NULL DEFAULT 'expense',
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `budget_categories_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.calendar_entries definition

CREATE TABLE IF NOT EXISTS `calendar_entries` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `text` text NOT NULL,
  `media_url` varchar(255) DEFAULT NULL,
  `date` date DEFAULT NULL,
  `moment` varchar(20) DEFAULT 'morning',
  `is_recurring` tinyint(1) DEFAULT 0,
  `recurrence_rule` varchar(100) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `category` enum('note','goal','event') DEFAULT 'note',
  `entry_type` enum('text','audio') DEFAULT 'text',
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `all_day` tinyint(1) NOT NULL DEFAULT 0,
  `start_time` varchar(5) DEFAULT NULL,
  `end_time` varchar(5) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_calendar_user_rel` (`user_id`),
  CONSTRAINT `fk_calendar_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=135 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.calendar_sync_map definition

CREATE TABLE IF NOT EXISTS `calendar_sync_map` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `zentry_id` int(11) NOT NULL,
  `provider` enum('google','apple') NOT NULL,
  `external_id` varchar(255) DEFAULT NULL,
  `external_href` varchar(1024) DEFAULT NULL,
  `etag` varchar(255) DEFAULT NULL,
  `last_synced_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_map_entry_provider` (`zentry_id`,`provider`),
  KEY `idx_map_external` (`provider`,`external_id`),
  KEY `idx_map_user` (`user_id`),
  CONSTRAINT `fk_sync_map_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sync_map_entry` FOREIGN KEY (`zentry_id`) REFERENCES `calendar_entries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.oauth_states definition

CREATE TABLE IF NOT EXISTS `oauth_states` (
  `state` varchar(255) NOT NULL,
  `purpose` enum('login','calendar') NOT NULL,
  `user_id` int(11) DEFAULT NULL,
  `expires_at` datetime NOT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`state`),
  KEY `idx_oauth_states_expiry` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.mood_entries definition

CREATE TABLE IF NOT EXISTS `mood_entries` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `mood` enum('great','ok','meh','bad') NOT NULL,
  `note` text DEFAULT NULL,
  `date` date NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unq_user_date` (`user_id`,`date`),
  CONSTRAINT `fk_mood_user_rel` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=127 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- zatyshok_db.transactions definition

CREATE TABLE IF NOT EXISTS `transactions` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `amount` decimal(10,2) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `category_id` int(11) DEFAULT NULL,
  `user_id` int(11) NOT NULL,
  `date` date NOT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `type` enum('expense','income') NOT NULL DEFAULT 'expense',
  PRIMARY KEY (`id`),
  KEY `user_id` (`user_id`),
  KEY `category_id` (`category_id`),
  CONSTRAINT `transactions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `transactions_ibfk_2` FOREIGN KEY (`category_id`) REFERENCES `budget_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=34 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- zatyshok_db.contact_messages definition

CREATE TABLE IF NOT EXISTS `contact_messages` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(80) NOT NULL,
  `email` varchar(160) NOT NULL,
  `subject` varchar(120) DEFAULT NULL,
  `message` text NOT NULL,
  `status` enum('new','read') NOT NULL DEFAULT 'new',
  `ip` varchar(64) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `read_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_contact_status_created` (`status`, `created_at`),
  KEY `idx_contact_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
