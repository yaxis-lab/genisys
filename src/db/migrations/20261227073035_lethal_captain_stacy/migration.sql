PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_conversation_table` (
	`id` text PRIMARY KEY NOT NULL,
	`session_id` text NOT NULL,
	`conversation_id` text NOT NULL UNIQUE,
	`role` text NOT NULL,
	`model_id` text,
	`model_name` text,
	`thinking_mode` integer,
	`reasoning_level` text,
	`content` text NOT NULL,
	`reasoning_content` text,
	`tool_call_id` text,
	`tool_icon` text DEFAULT 'WrenchIcon',
	`tool_name` text,
	`tool_args` text,
	`tool_status` text,
	`prompt_tokens` integer,
	`completion_tokens` integer,
	`total_tokens` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_conversation_table_session_id_session_table_id_fk` FOREIGN KEY (`session_id`) REFERENCES `session_table`(`id`)
);
--> statement-breakpoint
INSERT INTO `__new_conversation_table`(`id`, `session_id`, `conversation_id`, `role`, `model_id`, `model_name`, `reasoning_level`, `content`, `reasoning_content`, `tool_call_id`, `tool_icon`, `tool_name`, `tool_args`, `tool_status`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `created_at`, `updated_at`) SELECT `id`, `session_id`, `conversation_id`, `role`, `model_id`, `model_name`, `reasoning_level`, `content`, `reasoning_content`, `tool_call_id`, `tool_icon`, `tool_name`, `tool_args`, `tool_status`, `prompt_tokens`, `completion_tokens`, `total_tokens`, `created_at`, `updated_at` FROM `conversation_table`;--> statement-breakpoint
DROP TABLE `conversation_table`;--> statement-breakpoint
ALTER TABLE `__new_conversation_table` RENAME TO `conversation_table`;--> statement-breakpoint
PRAGMA foreign_keys=ON;