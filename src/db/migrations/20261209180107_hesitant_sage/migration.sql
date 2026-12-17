CREATE TABLE `conversation_table` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL UNIQUE,
	`role` text NOT NULL,
	`content` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `model_table` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`model_id` text NOT NULL,
	`active` integer DEFAULT true
);
