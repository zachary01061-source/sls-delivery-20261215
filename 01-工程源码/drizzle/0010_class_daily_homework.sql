CREATE TABLE `class_homework_links` (
	`id` text PRIMARY KEY NOT NULL,
	`day` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `class_homework_submissions` (
	`assignment_id` text NOT NULL,
	`attempt_seq` integer PRIMARY KEY NOT NULL,
	FOREIGN KEY (`assignment_id`) REFERENCES `class_homework_links`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`attempt_seq`) REFERENCES `activity`(`seq`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `class_homework_submitted` ON `class_homework_submissions` (`assignment_id`);--> statement-breakpoint
CREATE TABLE `class_homework_versions` (
	`day` text NOT NULL,
	`revision` integer NOT NULL,
	`items` text NOT NULL,
	`author` text NOT NULL,
	`published_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `class_homework_day_revision` ON `class_homework_versions` (`day`,`revision`);