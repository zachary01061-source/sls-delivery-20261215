CREATE TABLE `historical_attempts` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`unit_id` text NOT NULL,
	`position` integer NOT NULL,
	`payload` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `historical_owner_unit` ON `historical_attempts` (`name`,`unit_id`);--> statement-breakpoint
CREATE TABLE `student_accounts` (
	`name` text PRIMARY KEY NOT NULL,
	`key_hash` text NOT NULL,
	`position` integer NOT NULL
);
