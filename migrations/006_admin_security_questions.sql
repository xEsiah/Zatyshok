-- 006 : questions de sécurité pour l'administration
-- Remplace le code email 2FA : 2 questions tirées aléatoirement d'un pool
-- de 10, réponses stockées hachées (bcrypt).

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
