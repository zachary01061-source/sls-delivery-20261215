CREATE TABLE `activity` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`event_id` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`created_at` text NOT NULL,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `activity_once` ON `activity` (`name`,`kind`,`event_id`);--> statement-breakpoint
CREATE INDEX `activity_owner` ON `activity` (`name`,`seq`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`token` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`expires` integer NOT NULL
);
