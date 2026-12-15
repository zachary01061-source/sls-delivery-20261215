CREATE TABLE `bank_sso_redemptions` (
	`ticket` text PRIMARY KEY NOT NULL,
	`session_hash` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `bank_sso_expiry` ON `bank_sso_redemptions` (`expires`);