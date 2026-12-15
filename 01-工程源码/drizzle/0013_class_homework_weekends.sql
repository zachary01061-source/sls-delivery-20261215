CREATE TABLE `class_homework_weekends` (
	`start_day` text PRIMARY KEY NOT NULL,
	`end_day` text NOT NULL,
	`source_day` text NOT NULL,
	`source_revision` integer NOT NULL,
	`operation_id` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `class_homework_weekends_end_day_unique` ON `class_homework_weekends` (`end_day`);