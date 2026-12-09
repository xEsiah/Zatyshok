-- 008 : heure précise des entrées planner
-- Une entrée peut désormais porter une heure de début réelle (HH:MM) en plus
-- de son moment. La synchro utilise cette heure quand elle existe, sinon elle
-- retombe sur le créneau par défaut du moment.

ALTER TABLE `calendar_entries`
  ADD COLUMN IF NOT EXISTS `start_time` VARCHAR(5) NULL;

-- Reprend les anciens titres préfixés `[HH:MM]` écrits par l'écran d'écriture :
-- l'heure devient une vraie colonne et le préfixe disparaît du texte.
UPDATE `calendar_entries`
SET `start_time` = SUBSTRING(`text`, 2, 5),
    `text` = TRIM(SUBSTRING(`text`, 8))
WHERE `all_day` = 0
  AND `text` REGEXP '^\\[[0-2][0-9]:[0-5][0-9]\\] ';
