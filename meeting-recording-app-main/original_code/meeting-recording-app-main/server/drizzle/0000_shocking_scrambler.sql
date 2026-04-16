-- 用户表
CREATE TABLE IF NOT EXISTS `users` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`username` text NOT NULL,
	`email` text NOT NULL,
	`password` text NOT NULL,
	`phone` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	UNIQUE(`username`),
	UNIQUE(`email`)
);

-- 录音记录表
CREATE TABLE IF NOT EXISTS `recording_records` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` integer,
	`audio_url` text NOT NULL,
	`file_key` text,
	`text` text,
	`keywords` text,
	`mindmap` text,
	`translation` text,
	`target_language` text,
	`source_language` text,
	`duration` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);

-- 创建索引
CREATE INDEX IF NOT EXISTS `recording_records_user_id_index` ON `recording_records` (`user_id`);
CREATE INDEX IF NOT EXISTS `recording_records_created_at_index` ON `recording_records` (`created_at`);
CREATE INDEX IF NOT EXISTS `recording_records_target_language_index` ON `recording_records` (`target_language`);
CREATE INDEX IF NOT EXISTS `users_email_index` ON `users` (`email`);
CREATE INDEX IF NOT EXISTS `users_username_index` ON `users` (`username`);
