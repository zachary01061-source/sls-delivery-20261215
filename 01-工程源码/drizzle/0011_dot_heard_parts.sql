CREATE TABLE `dot_heard_parts` (
	`attempt_seq` integer NOT NULL,
	`recording_hash` text NOT NULL,
	`part` integer NOT NULL,
	`parts` integer NOT NULL,
	FOREIGN KEY (`attempt_seq`) REFERENCES `activity`(`seq`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `dot_heard_recording_part` ON `dot_heard_parts` (`attempt_seq`,`recording_hash`,`part`);