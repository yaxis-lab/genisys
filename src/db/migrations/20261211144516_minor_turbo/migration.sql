PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_conversation_table` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`conversation_id` text NOT NULL UNIQUE,
	`role` text NOT NULL,
	`content` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_conversation_table_session_id_session_table_id_fk` FOREIGN KEY (`session_id`) REFERENCES `session_table`(`id`)
);
--> statement-breakpoint
INSERT INTO `__new_conversation_table`(`id`, `session_id`, `conversation_id`, `role`, `content`, `created_at`, `updated_at`) SELECT `id`, `session_id`, `conversation_id`, `role`, `content`, `created_at`, `updated_at` FROM `conversation_table`;--> statement-breakpoint
DROP TABLE `conversation_table`;--> statement-breakpoint
ALTER TABLE `__new_conversation_table` RENAME TO `conversation_table`;--> statement-breakpoint
PRAGMA foreign_keys=ON;