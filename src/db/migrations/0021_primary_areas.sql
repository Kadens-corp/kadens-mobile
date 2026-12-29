ALTER TABLE `exercise` ADD `primary_areas` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
-- Écrit à la main (#151) : sans `since`, le prochain pull redescend toute la
-- bibliothèque, et avec elle les muscles principaux des exercices qui n'ont pas
-- bougé depuis. Un delta ne les apporterait jamais.
UPDATE `sync_state` SET `server_time` = NULL;
