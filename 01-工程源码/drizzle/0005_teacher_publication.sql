CREATE TABLE `review_audit` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`attempt_seq` integer NOT NULL,
	`version` integer NOT NULL,
	`revision` integer NOT NULL,
	`mutation_id` text NOT NULL,
	`action` text NOT NULL,
	`actor` text NOT NULL,
	`created_at` text NOT NULL,
	`snapshot` text NOT NULL,
	FOREIGN KEY (`attempt_seq`) REFERENCES `activity`(`seq`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `review_audit_version` ON `review_audit` (`attempt_seq`,`version`);--> statement-breakpoint
CREATE UNIQUE INDEX `review_request_once` ON `review_audit` (`attempt_seq`,`mutation_id`);--> statement-breakpoint
CREATE TABLE `teacher_reviews` (
	`attempt_seq` integer PRIMARY KEY NOT NULL,
	`version` integer NOT NULL,
	`revision` integer NOT NULL,
	`mutation_id` text NOT NULL,
	`draft` text,
	`published` text,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`attempt_seq`) REFERENCES `activity`(`seq`) ON UPDATE no action ON DELETE cascade
);
