CREATE TABLE `admin_user` (
  `id` text PRIMARY KEY NOT NULL CONSTRAINT `admin_user_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `name` text NOT NULL,
  `email` text NOT NULL,
  `email_verified` integer NOT NULL,
  `image` text,
  `username` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);

CREATE UNIQUE INDEX `admin_user_email_unique` ON `admin_user` (`email`);
CREATE UNIQUE INDEX `admin_user_username_unique` ON `admin_user` (`username`);

CREATE TABLE `admin_account` (
  `id` text PRIMARY KEY NOT NULL CONSTRAINT `admin_account_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `account_id` text NOT NULL,
  `provider_id` text NOT NULL,
  `user_id` text NOT NULL REFERENCES `admin_user` (`id`) ON DELETE CASCADE,
  `access_token` text,
  `refresh_token` text,
  `id_token` text,
  `access_token_expires_at` integer,
  `refresh_token_expires_at` integer,
  `scope` text,
  `password` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);

CREATE UNIQUE INDEX `admin_account_user_id_unique` ON `admin_account` (`user_id`);

CREATE TABLE `admin_session` (
  `id` text PRIMARY KEY NOT NULL CONSTRAINT `admin_session_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `expires_at` integer NOT NULL,
  `token` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  `ip_address` text,
  `user_agent` text,
  `user_id` text NOT NULL REFERENCES `admin_user` (`id`) ON DELETE CASCADE
);

CREATE UNIQUE INDEX `admin_session_token_unique` ON `admin_session` (`token`);
CREATE INDEX `admin_session_user_id_idx` ON `admin_session` (`user_id`);
