CREATE TABLE `vocabulary_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`day` text NOT NULL,
	`unit_id` text NOT NULL,
	`assigned_by` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `vocab_day_unit` ON `vocabulary_assignments` (`day`,`unit_id`);