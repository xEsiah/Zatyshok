-- 004 : drapeaux d'erreur d'authentification des fournisseurs calendrier
-- (révocation manuelle côté Google/Apple, mot de passe spécifique invalidé…).

ALTER TABLE `users`
  ADD COLUMN IF NOT EXISTS `google_auth_error` TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS `apple_auth_error` TINYINT(1) NOT NULL DEFAULT 0;
