ALTER TABLE `crew` ADD COLUMN `status` text NOT NULL DEFAULT 'draft'
  CONSTRAINT `crew_status_check` CHECK (`status` IN ('draft', 'submitted'));

-- Allocate IDs for legacy rows before copying their foreign keys.

CREATE TABLE `_primary_id_migration` (
  `entity` text NOT NULL,
  `old_id` text NOT NULL,
  `id` text NOT NULL,
  PRIMARY KEY (`entity`, `old_id`),
  UNIQUE (`entity`, `id`)
);

CREATE TABLE `_legacy_primary_keys` (`entity` text NOT NULL, `old_id` text NOT NULL);

INSERT INTO `_legacy_primary_keys` SELECT 'inventory_stock', CAST(rowid AS text) FROM `inventory_stock`;
INSERT INTO `_legacy_primary_keys` SELECT 'inventory_adjustments', CAST(`id` AS text) FROM `inventory_adjustments`;
INSERT INTO `_legacy_primary_keys` SELECT 'in_person_sales', CAST(`id` AS text) FROM `in_person_sales`;
INSERT INTO `_legacy_primary_keys` SELECT 'orders', CAST(`id` AS text) FROM `orders`;
INSERT INTO `_legacy_primary_keys` SELECT 'order_items', CAST(`id` AS text) FROM `order_items`;
INSERT INTO `_legacy_primary_keys` SELECT 'user', CAST(`id` AS text) FROM `user`;
INSERT INTO `_legacy_primary_keys` SELECT 'account', CAST(`id` AS text) FROM `account`;
INSERT INTO `_legacy_primary_keys` SELECT 'session', CAST(`id` AS text) FROM `session`;
INSERT INTO `_legacy_primary_keys` SELECT 'verification', CAST(`id` AS text) FROM `verification`;
INSERT INTO `_legacy_primary_keys` SELECT 'rate_limit', CAST(`id` AS text) FROM `rate_limit`;
INSERT INTO `_legacy_primary_keys` SELECT 'crew', CAST(`slug` AS text) FROM `crew`;
INSERT INTO `_legacy_primary_keys` SELECT 'crew_email_code', CAST(`email_key` AS text) FROM `crew_email_code`;

WITH RECURSIVE
`generated_ids` (`entity`, `old_id`, `id`) AS (
  SELECT `entity`, `old_id`, '' FROM `_legacy_primary_keys`
  UNION ALL
  SELECT `entity`, `old_id`, `id` || substr('0123456789abcdefghijklmnopqrstuvwxyz',
    1 + (random() & 0x7fffffffffffffff) % 36, 1)
  FROM `generated_ids` WHERE length(`id`) < 16
)
INSERT INTO `_primary_id_migration` (`entity`, `old_id`, `id`)
SELECT `entity`, `old_id`, `id` FROM `generated_ids` WHERE length(`id`) = 16;

DROP TABLE `_legacy_primary_keys`;

-- The old tables keep their foreign keys until the new tables have been populated.

ALTER TABLE `inventory_stock` RENAME TO `_legacy_inventory_stock`;
ALTER TABLE `inventory_adjustments` RENAME TO `_legacy_inventory_adjustments`;
ALTER TABLE `in_person_sales` RENAME TO `_legacy_in_person_sales`;
ALTER TABLE `orders` RENAME TO `_legacy_orders`;
ALTER TABLE `order_items` RENAME TO `_legacy_order_items`;
ALTER TABLE `user` RENAME TO `_legacy_user`;
ALTER TABLE `account` RENAME TO `_legacy_account`;
ALTER TABLE `session` RENAME TO `_legacy_session`;
ALTER TABLE `verification` RENAME TO `_legacy_verification`;
ALTER TABLE `rate_limit` RENAME TO `_legacy_rate_limit`;
ALTER TABLE `crew` RENAME TO `_legacy_crew`;
ALTER TABLE `crew_email_code` RENAME TO `_legacy_crew_email_code`;

CREATE TABLE `inventory_stock` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `inventory_stock_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `product_id` text NOT NULL,
  `size` text NOT NULL,
  `base_quantity` integer NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);

CREATE TABLE `inventory_adjustments` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `inventory_adjustments_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `product_id` text NOT NULL,
  `size` text NOT NULL,
  `delta` integer NOT NULL,
  `reason` text NOT NULL,
  `created_at` text NOT NULL
);

CREATE TABLE `in_person_sales` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `in_person_sales_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `product_id` text NOT NULL,
  `size` text NOT NULL,
  `quantity` integer NOT NULL,
  `note` text,
  `created_at` text NOT NULL
);

CREATE TABLE `orders` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `orders_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `stripe_session_id` text NOT NULL,
  `stripe_payment_intent_id` text,
  `customer_email` text NOT NULL,
  `customer_name` text,
  `fulfilled` integer DEFAULT false NOT NULL,
  `paid_at` text NOT NULL,
  `created_at` text NOT NULL,
  `updated_at` text NOT NULL
);

CREATE TABLE `order_items` (
  `id` text PRIMARY KEY NOT NULL
    CONSTRAINT `order_items_id_check` CHECK (length(`id`) = 16 AND `id` NOT GLOB '*[^a-z0-9]*'),
  `order_id` text NOT NULL,
  `product_id` text NOT NULL,
  `product_name` text NOT NULL,
  `size` text NOT NULL,
  `quantity` integer NOT NULL,
  `unit_amount` integer NOT NULL,
  `currency` text NOT NULL,
  FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE cascade
);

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
  `manager_id` text NOT NULL REFERENCES `user` (`id`)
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

-- Copy rows in their original order, translating references to the new IDs.

INSERT INTO `inventory_stock` (
  `id`, `product_id`, `size`, `base_quantity`, `created_at`, `updated_at`
)
SELECT
  ids.`id`, old.`product_id`, old.`size`, old.`base_quantity`, old.`created_at`, old.`updated_at`
FROM `_legacy_inventory_stock` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'inventory_stock'
  AND ids.`old_id` = CAST(old.rowid AS text)
ORDER BY old.rowid;

INSERT INTO `inventory_adjustments` (
  `id`, `product_id`, `size`, `delta`, `reason`, `created_at`
)
SELECT
  ids.`id`, old.`product_id`, old.`size`, old.`delta`, old.`reason`, old.`created_at`
FROM `_legacy_inventory_adjustments` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'inventory_adjustments'
  AND ids.`old_id` = CAST(old.`id` AS text)
ORDER BY old.rowid;

INSERT INTO `in_person_sales` (
  `id`, `product_id`, `size`, `quantity`, `note`, `created_at`
)
SELECT
  ids.`id`, old.`product_id`, old.`size`, old.`quantity`, old.`note`, old.`created_at`
FROM `_legacy_in_person_sales` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'in_person_sales'
  AND ids.`old_id` = CAST(old.`id` AS text)
ORDER BY old.rowid;

INSERT INTO `orders` (
  `id`, `stripe_session_id`, `stripe_payment_intent_id`, `customer_email`, `customer_name`,
  `fulfilled`, `paid_at`, `created_at`, `updated_at`
)
SELECT
  ids.`id`, old.`stripe_session_id`, old.`stripe_payment_intent_id`, old.`customer_email`,
  old.`customer_name`, old.`fulfilled`, old.`paid_at`, old.`created_at`, old.`updated_at`
FROM `_legacy_orders` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'orders'
  AND ids.`old_id` = CAST(old.`id` AS text)
ORDER BY old.rowid;

INSERT INTO `order_items` (
  `id`, `order_id`, `product_id`, `product_name`, `size`, `quantity`, `unit_amount`, `currency`
)
SELECT
  ids.`id`,
  (SELECT `id` FROM `_primary_id_migration` WHERE `entity` = 'orders' AND `old_id` = CAST(old.`order_id` AS text)),
  old.`product_id`, old.`product_name`, old.`size`, old.`quantity`, old.`unit_amount`, old.`currency`
FROM `_legacy_order_items` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'order_items'
  AND ids.`old_id` = CAST(old.`id` AS text)
ORDER BY old.rowid;

INSERT INTO `user` (
  `id`, `name`, `email`, `email_verified`, `role`, `image`, `created_at`, `updated_at`
)
SELECT
  ids.`id`, old.`name`, old.`email`, old.`email_verified`, old.`role`, old.`image`, old.`created_at`,
  old.`updated_at`
FROM `_legacy_user` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'user'
  AND ids.`old_id` = CAST(old.`id` AS text)
ORDER BY old.rowid;

INSERT INTO `account` (
  `id`, `account_id`, `provider_id`, `user_id`, `access_token`, `refresh_token`, `id_token`,
  `access_token_expires_at`, `refresh_token_expires_at`, `scope`, `password`, `created_at`,
  `updated_at`
)
SELECT
  ids.`id`,
  CASE WHEN old.`provider_id` = 'credential' AND old.`account_id` = old.`user_id`
      THEN (SELECT `id` FROM `_primary_id_migration` WHERE `entity` = 'user' AND `old_id` = old.`user_id`)
      ELSE old.`account_id` END,
  old.`provider_id`,
  (SELECT `id` FROM `_primary_id_migration` WHERE `entity` = 'user' AND `old_id` = CAST(old.`user_id` AS text)),
  old.`access_token`, old.`refresh_token`, old.`id_token`, old.`access_token_expires_at`,
  old.`refresh_token_expires_at`, old.`scope`, old.`password`, old.`created_at`, old.`updated_at`
FROM `_legacy_account` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'account'
  AND ids.`old_id` = CAST(old.`id` AS text)
ORDER BY old.rowid;

INSERT INTO `session` (
  `id`, `expires_at`, `token`, `created_at`, `updated_at`, `ip_address`, `user_agent`, `user_id`
)
SELECT
  ids.`id`, old.`expires_at`, old.`token`, old.`created_at`, old.`updated_at`, old.`ip_address`,
  old.`user_agent`,
  (SELECT `id` FROM `_primary_id_migration` WHERE `entity` = 'user' AND `old_id` = CAST(old.`user_id` AS text))
FROM `_legacy_session` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'session'
  AND ids.`old_id` = CAST(old.`id` AS text)
ORDER BY old.rowid;

INSERT INTO `verification` (
  `id`, `identifier`, `value`, `expires_at`, `created_at`, `updated_at`
)
SELECT
  ids.`id`, old.`identifier`, old.`value`, old.`expires_at`, old.`created_at`, old.`updated_at`
FROM `_legacy_verification` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'verification'
  AND ids.`old_id` = CAST(old.`id` AS text)
ORDER BY old.rowid;

INSERT INTO `rate_limit` (
  `id`, `key`, `count`, `last_request`
)
SELECT
  ids.`id`, old.`key`, old.`count`, old.`last_request`
FROM `_legacy_rate_limit` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'rate_limit'
  AND ids.`old_id` = CAST(old.`id` AS text)
ORDER BY old.rowid;

INSERT INTO `crew` (
  `id`, `slug`, `name`, `city`, `country`, `instagram`, `bio`, `status`, `manager_id`
)
SELECT
  ids.`id`, old.`slug`, old.`name`, old.`city`, old.`country`, old.`instagram`, old.`bio`,
  old.`status`,
  (SELECT `id` FROM `_primary_id_migration` WHERE `entity` = 'user' AND `old_id` = CAST(old.`manager_id` AS text))
FROM `_legacy_crew` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'crew'
  AND ids.`old_id` = CAST(old.`slug` AS text)
ORDER BY old.rowid;

INSERT INTO `crew_email_code` (
  `id`, `email_key`, `nonce`, `expires_at`, `attempts`, `consumed`, `last_sent_at`,
  `window_started_at`, `send_count`
)
SELECT
  ids.`id`, old.`email_key`, old.`nonce`, old.`expires_at`, old.`attempts`, old.`consumed`,
  old.`last_sent_at`, old.`window_started_at`, old.`send_count`
FROM `_legacy_crew_email_code` AS old
JOIN `_primary_id_migration` AS ids ON ids.`entity` = 'crew_email_code'
  AND ids.`old_id` = CAST(old.`email_key` AS text)
ORDER BY old.rowid;

DROP TABLE `_legacy_crew_email_code`;
DROP TABLE `_legacy_crew`;
DROP TABLE `_legacy_rate_limit`;
DROP TABLE `_legacy_verification`;
DROP TABLE `_legacy_session`;
DROP TABLE `_legacy_account`;
DROP TABLE `_legacy_user`;
DROP TABLE `_legacy_order_items`;
DROP TABLE `_legacy_orders`;
DROP TABLE `_legacy_in_person_sales`;
DROP TABLE `_legacy_inventory_adjustments`;
DROP TABLE `_legacy_inventory_stock`;
DROP TABLE `_primary_id_migration`;

CREATE UNIQUE INDEX `inventory_stock_product_size_idx`
ON `inventory_stock` (`product_id`, `size`);
CREATE INDEX `inventory_adjustments_product_size_idx`
ON `inventory_adjustments` (`product_id`, `size`);
CREATE INDEX `in_person_sales_product_size_idx`
ON `in_person_sales` (`product_id`, `size`);
CREATE UNIQUE INDEX `orders_stripe_session_id_idx`
ON `orders` (`stripe_session_id`);
CREATE INDEX `orders_customer_email_idx`
ON `orders` (`customer_email`);
CREATE INDEX `orders_fulfilled_paid_at_idx`
ON `orders` (`fulfilled`, `paid_at`);
CREATE INDEX `order_items_product_size_idx`
ON `order_items` (`product_id`, `size`);
CREATE UNIQUE INDEX `order_items_order_product_size_idx`
ON `order_items` (`order_id`, `product_id`, `size`);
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
