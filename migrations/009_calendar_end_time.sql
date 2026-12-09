-- 009 : heure de fin des entrées planner
-- Un créneau peut désormais porter une heure de fin réelle (HH:MM) en plus de
-- son heure de début. Sans heure de fin, la synchronisation conserve la durée
-- par défaut d'une heure.

ALTER TABLE `calendar_entries`
  ADD COLUMN IF NOT EXISTS `end_time` VARCHAR(5) NULL;
