CREATE TABLE IF NOT EXISTS `inventory_stock` (
  `product_id` text NOT NULL,
  `size` text NOT NULL,
  `base_quantity` integer NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS `inventory_stock_product_size_idx`
ON `inventory_stock` (`product_id`, `size`);

CREATE TABLE IF NOT EXISTS `inventory_adjustments` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `product_id` text NOT NULL,
  `size` text NOT NULL,
  `delta` integer NOT NULL,
  `reason` text NOT NULL,
  `created_at` text NOT NULL
);
CREATE INDEX IF NOT EXISTS `inventory_adjustments_product_size_idx`
ON `inventory_adjustments` (`product_id`, `size`);

CREATE TABLE IF NOT EXISTS `in_person_sales` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `product_id` text NOT NULL,
  `size` text NOT NULL,
  `quantity` integer NOT NULL,
  `note` text,
  `created_at` text NOT NULL
);
CREATE INDEX IF NOT EXISTS `in_person_sales_product_size_idx`
ON `in_person_sales` (`product_id`, `size`);

CREATE TABLE IF NOT EXISTS `orders` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `stripe_session_id` text NOT NULL,
  `stripe_payment_intent_id` text,
  `customer_email` text NOT NULL,
  `customer_name` text,
  `fulfilled` integer DEFAULT false NOT NULL,
  `paid_at` text NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS `orders_stripe_session_id_idx`
ON `orders` (`stripe_session_id`);
CREATE INDEX IF NOT EXISTS `orders_customer_email_idx`
ON `orders` (`customer_email`);
CREATE INDEX IF NOT EXISTS `orders_fulfilled_paid_at_idx`
ON `orders` (`fulfilled`, `paid_at`);

CREATE TABLE IF NOT EXISTS `order_items` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `order_id` integer NOT NULL,
  `product_id` text NOT NULL,
  `product_name` text NOT NULL,
  `size` text NOT NULL,
  `quantity` integer NOT NULL,
  `unit_amount` integer NOT NULL,
  `currency` text NOT NULL,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade
);
CREATE INDEX IF NOT EXISTS `order_items_product_size_idx`
ON `order_items` (`product_id`, `size`);

CREATE UNIQUE INDEX IF NOT EXISTS `order_items_order_product_size_idx`
ON `order_items` (`order_id`, `product_id`, `size`);

INSERT OR IGNORE INTO `inventory_stock`
  (`product_id`, `size`, `base_quantity`, `created_at`, `updated_at`)
VALUES
  ('vol-6-tee', 'S', 5, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('vol-6-tee', 'M', 20, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('vol-6-tee', 'L', 35, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('vol-6-tee', 'XL', 15, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('classic-tee', 'S', 20, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('classic-tee', 'M', 30, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('classic-tee', 'L', 30, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('classic-tee', 'XL', 20, '2026-06-07T00:00:00.000Z', '2026-06-07T00:00:00.000Z'),
  ('blue-embroidered-tee', 'S', 1, '2026-06-15T00:00:00.000Z', '2026-06-15T00:00:00.000Z'),
  ('blue-embroidered-tee', 'L', 10, '2026-06-15T00:00:00.000Z', '2026-06-15T00:00:00.000Z'),
  ('blue-embroidered-tee', 'XL', 10, '2026-06-15T00:00:00.000Z', '2026-06-15T00:00:00.000Z'),
  ('blue-embroidered-tee', 'XXL', 3, '2026-06-15T00:00:00.000Z', '2026-06-15T00:00:00.000Z');

CREATE TABLE `user` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `user_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `name` text NOT NULL,
  `email` text NOT NULL,
  `email_verified` integer DEFAULT false NOT NULL,
  `role` text NOT NULL DEFAULT 'crew_manager' CONSTRAINT `user_role_check` CHECK (`role` = 'crew_manager'),
  `image` text,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);

CREATE TABLE `account` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `account_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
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

CREATE TABLE `session` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `session_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `expires_at` integer NOT NULL,
  `token` text NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  `ip_address` text,
  `user_agent` text,
  `user_id` text NOT NULL,
  FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);

CREATE TABLE `verification` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `verification_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `identifier` text NOT NULL,
  `value` text NOT NULL,
  `expires_at` integer NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL
);

CREATE TABLE `rate_limit` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `rate_limit_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `key` text NOT NULL,
  `count` integer NOT NULL,
  `last_request` integer NOT NULL
);

CREATE TABLE `crew` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `crew_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `slug` text NOT NULL,
  `name` text NOT NULL,
  `city` text,
  `country` text,
  `instagram` text,
  `bio` text,
  `status` text NOT NULL DEFAULT 'draft'
    CONSTRAINT `crew_status_check` CHECK (`status` IN ('draft', 'submitted')),
  `manager_id` text NOT NULL REFERENCES `user` (`id`),
  `categories` text NOT NULL DEFAULT '[]'
);

CREATE TABLE `crew_email_code` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `crew_email_code_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `email_key` text NOT NULL,
  `nonce` text NOT NULL,
  `expires_at` integer NOT NULL,
  `attempts` integer NOT NULL,
  `consumed` integer NOT NULL,
  `last_sent_at` integer NOT NULL,
  `window_started_at` integer NOT NULL,
  `send_count` integer NOT NULL
);

CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);
CREATE INDEX `account_user_id_idx` ON `account` (`user_id`);
CREATE INDEX `crew_manager_id_idx` ON `crew` (`manager_id`);
CREATE UNIQUE INDEX `rate_limit_key_unique` ON `rate_limit` (`key`);
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);
CREATE INDEX `session_user_id_idx` ON `session` (`user_id`);
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);
CREATE INDEX `crew_email_code_window_idx` ON `crew_email_code` (`window_started_at`);

CREATE UNIQUE INDEX `crew_slug_unique` ON `crew` (`slug`);
CREATE UNIQUE INDEX `crew_email_code_email_key_unique` ON `crew_email_code` (`email_key`);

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

CREATE TABLE `crew_member` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `crew_member_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `crew_id` text NOT NULL REFERENCES `crew` (`id`) ON DELETE CASCADE,
  `first_name` text NOT NULL,
  `last_name` text NOT NULL,
  `alias` text,
  `instagram` text,
  `under_16` integer NOT NULL DEFAULT false
);

CREATE INDEX `crew_member_crew_id_idx` ON `crew_member` (`crew_id`);

CREATE TRIGGER `crew_u16_registration`
BEFORE UPDATE OF `categories` ON `crew`
WHEN EXISTS (
  SELECT 1 FROM json_each(NEW.`categories`) WHERE value IN ('u16_breaking', 'u16_openstyle')
) AND (
  NOT EXISTS (SELECT 1 FROM `crew_member` WHERE `crew_id` = NEW.`id`)
  OR EXISTS (SELECT 1 FROM `crew_member` WHERE `crew_id` = NEW.`id` AND `under_16` <> 1)
)
BEGIN
  SELECT RAISE(ABORT, 'crew_u16_ineligible');
END;

CREATE TRIGGER `crew_u16_member_insert`
BEFORE INSERT ON `crew_member`
WHEN NEW.`under_16` <> 1 AND EXISTS (
  SELECT 1 FROM `crew`, json_each(`crew`.`categories`)
  WHERE `crew`.`id` = NEW.`crew_id` AND value IN ('u16_breaking', 'u16_openstyle')
)
BEGIN
  SELECT RAISE(ABORT, 'crew_u16_ineligible');
END;

CREATE TRIGGER `crew_u16_member_update`
BEFORE UPDATE OF `under_16` ON `crew_member`
WHEN NEW.`under_16` <> 1 AND EXISTS (
  SELECT 1 FROM `crew`, json_each(`crew`.`categories`)
  WHERE `crew`.`id` = NEW.`crew_id` AND value IN ('u16_breaking', 'u16_openstyle')
)
BEGIN
  SELECT RAISE(ABORT, 'crew_u16_ineligible');
END;

CREATE TRIGGER `crew_u16_member_delete`
BEFORE DELETE ON `crew_member`
WHEN EXISTS (
  SELECT 1 FROM `crew`, json_each(`crew`.`categories`)
  WHERE `crew`.`id` = OLD.`crew_id` AND value IN ('u16_breaking', 'u16_openstyle')
) AND NOT EXISTS (
  SELECT 1 FROM `crew_member` WHERE `crew_id` = OLD.`crew_id` AND `id` <> OLD.`id`
)
BEGIN
  SELECT RAISE(ABORT, 'crew_u16_ineligible');
END;
