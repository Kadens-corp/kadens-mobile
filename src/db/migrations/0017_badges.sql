CREATE TABLE `badge_celebration` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`badge_key` text NOT NULL,
	`level` integer NOT NULL,
	`payload` text NOT NULL,
	`received_at` text NOT NULL,
	`shown_at` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `badge_celebration_level` ON `badge_celebration` (`badge_key`,`level`);--> statement-breakpoint
CREATE INDEX `badge_celebration_pending` ON `badge_celebration` (`shown_at`);--> statement-breakpoint
CREATE TABLE `badge_shelf` (
	`id` integer PRIMARY KEY NOT NULL,
	`etag` text,
	`payload` text NOT NULL,
	`fetched_at` text NOT NULL
);
