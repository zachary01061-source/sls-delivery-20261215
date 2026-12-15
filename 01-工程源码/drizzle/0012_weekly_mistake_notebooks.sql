CREATE TABLE `weekly_note_assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`classId` text NOT NULL,
	`week` integer NOT NULL,
	`title` text NOT NULL,
	`subject` text NOT NULL,
	`instructions` text NOT NULL,
	`dueDate` text DEFAULT '' NOT NULL,
	`minEntries` integer DEFAULT 1 NOT NULL,
	`active` integer DEFAULT 1 NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`studentIds` text NOT NULL,
	`authorId` text NOT NULL,
	`authorName` text NOT NULL,
	`createdAt` integer NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weekly_note_class_week` ON `weekly_note_assignments` (`classId`,`week`);--> statement-breakpoint
CREATE TABLE `weekly_note_drafts` (
	`assignmentId` text NOT NULL,
	`studentId` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`content` text NOT NULL,
	`updatedAt` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weekly_note_draft_owner` ON `weekly_note_drafts` (`assignmentId`,`studentId`);--> statement-breakpoint
CREATE TABLE `weekly_note_submissions` (
	`id` text PRIMARY KEY NOT NULL,
	`assignmentId` text NOT NULL,
	`studentId` text NOT NULL,
	`version` integer NOT NULL,
	`draftVersion` integer NOT NULL,
	`content` text NOT NULL,
	`submittedAt` integer NOT NULL,
	`status` text DEFAULT 'submitted' NOT NULL,
	`feedback` text DEFAULT '' NOT NULL,
	`reviewedAt` integer DEFAULT 0 NOT NULL,
	`reviewedByName` text DEFAULT '' NOT NULL,
	`reviewVersion` integer DEFAULT 0 NOT NULL,
	`late` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `weekly_note_submission_version` ON `weekly_note_submissions` (`assignmentId`,`studentId`,`version`);--> statement-breakpoint
CREATE UNIQUE INDEX `weekly_note_submission_draft` ON `weekly_note_submissions` (`assignmentId`,`studentId`,`draftVersion`);--> statement-breakpoint
CREATE INDEX `weekly_note_student_history` ON `weekly_note_submissions` (`studentId`,`submittedAt`);