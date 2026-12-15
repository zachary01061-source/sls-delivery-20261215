CREATE TABLE `graduation_targets` (
	`name` text PRIMARY KEY NOT NULL,
	`target` real NOT NULL,
	FOREIGN KEY (`name`) REFERENCES `student_accounts`(`name`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `mock_exams` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`date` text NOT NULL,
	`source` text NOT NULL,
	`listening` real NOT NULL,
	`reading` real NOT NULL,
	`writing` real NOT NULL,
	`speaking` real NOT NULL,
	FOREIGN KEY (`name`) REFERENCES `student_accounts`(`name`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `mock_exam_request` ON `mock_exams` (`name`,`id`);--> statement-breakpoint
CREATE INDEX `mock_exam_owner_date` ON `mock_exams` (`name`,`date`);