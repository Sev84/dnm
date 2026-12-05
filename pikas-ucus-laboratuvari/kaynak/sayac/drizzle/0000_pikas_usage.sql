CREATE TABLE `usage_sessions` (
	`session_key` text PRIMARY KEY NOT NULL,
	`experimented` integer NOT NULL,
	CONSTRAINT "binary_flag" CHECK("usage_sessions"."experimented" IN (0, 1))
);
--> statement-breakpoint
CREATE TABLE `usage_totals` (
	`id` integer PRIMARY KEY NOT NULL,
	`visits` integer NOT NULL,
	`experiments` integer NOT NULL,
	CONSTRAINT "singleton" CHECK("usage_totals"."id" = 1),
	CONSTRAINT "valid_totals" CHECK("usage_totals"."experiments" >= 0 AND "usage_totals"."visits" >= "usage_totals"."experiments")
);
