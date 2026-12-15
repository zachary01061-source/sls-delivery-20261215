CREATE TABLE `marking_jobs` (
	`attempt_seq` integer PRIMARY KEY NOT NULL,
	`state` text NOT NULL,
	`lease` text NOT NULL,
	`expires` integer NOT NULL,
	`receipt` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`attempt_seq`) REFERENCES `activity`(`seq`) ON UPDATE no action ON DELETE cascade
);
