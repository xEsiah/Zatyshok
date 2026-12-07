-- 005 : événements « jour entier »
-- Les entrées marquées all_day ne sont pas converties en créneau horaire :
-- elles restent des événements date-only côté Google Calendar et Apple.

ALTER TABLE `calendar_entries`
  ADD COLUMN IF NOT EXISTS `all_day` TINYINT(1) NOT NULL DEFAULT 0;
