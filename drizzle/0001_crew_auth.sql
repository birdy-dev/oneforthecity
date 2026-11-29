CREATE TABLE `user` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `email` text NOT NULL,
  `email_verified` integer DEFAULT false NOT NULL,
  `role` text NOT NULL DEFAULT 'crew_manager' CONSTRAINT `user_role_check` CHECK (`role` = 'crew_manager'),
  `image` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);

CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);

CREATE TABLE `account` (
  `id` text PRIMARY KEY NOT NULL,
  `account_id` text NOT NULL,
  `provider_id` text NOT NULL,
  `user_id` text NOT NULL,
  `access_token` text,
  `refresh_token` text,
  `id_token` text,
  `access_token_expires_at` integer,
  `refresh_token_expires_at` integer,
  `scope` text,
  `password` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);

CREATE INDEX `account_user_id_idx` ON `account` (`user_id`);

CREATE TABLE `crew` (
  `slug` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `city` text,
  `country` text,
  `instagram` text,
  `bio` text,
  `manager_id` text NOT NULL REFERENCES `user` (`id`)
);

CREATE INDEX `crew_manager_id_idx` ON `crew` (`manager_id`);

CREATE TABLE `rate_limit` (
  `id` text PRIMARY KEY NOT NULL,
  `key` text NOT NULL,
  `count` integer NOT NULL,
  `last_request` integer NOT NULL
);

CREATE UNIQUE INDEX `rate_limit_key_unique` ON `rate_limit` (`key`);

CREATE TABLE `session` (
  `id` text PRIMARY KEY NOT NULL,
  `expires_at` integer NOT NULL,
  `token` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  `ip_address` text,
  `user_agent` text,
  `user_id` text NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);

CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);

CREATE INDEX `session_user_id_idx` ON `session` (`user_id`);

CREATE TABLE `verification` (
  `id` text PRIMARY KEY NOT NULL,
  `identifier` text NOT NULL,
  `value` text NOT NULL,
  `expires_at` integer NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);

CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);

CREATE TABLE `crew_email_code` (
  `email_key` text PRIMARY KEY NOT NULL,
  `nonce` text NOT NULL,
  `expires_at` integer NOT NULL,
  `attempts` integer NOT NULL,
  `consumed` integer NOT NULL,
  `last_sent_at` integer NOT NULL,
  `window_started_at` integer NOT NULL,
  `send_count` integer NOT NULL
);

CREATE INDEX `crew_email_code_window_idx` ON `crew_email_code` (`window_started_at`);

CREATE TRIGGER `crew_manager_limit_insert`
BEFORE INSERT ON `crew`
WHEN (SELECT COUNT(*) FROM `crew` WHERE `manager_id` = NEW.`manager_id`) >= 3
BEGIN
  SELECT RAISE(ABORT, 'crew_manager_limit_reached');
END;

CREATE TRIGGER `crew_manager_limit_update`
BEFORE UPDATE OF `manager_id` ON `crew`
WHEN NEW.`manager_id` <> OLD.`manager_id`
  AND (SELECT COUNT(*) FROM `crew` WHERE `manager_id` = NEW.`manager_id`) >= 3
BEGIN
  SELECT RAISE(ABORT, 'crew_manager_limit_reached');
END;
