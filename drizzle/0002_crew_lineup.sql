ALTER TABLE `crew` ADD COLUMN `status` text NOT NULL DEFAULT 'draft'
  CONSTRAINT `crew_status_check` CHECK (`status` IN ('draft', 'submitted'));

CREATE TABLE `crew_member` (
  `id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
  `crew_slug` text NOT NULL REFERENCES `crew` (`slug`) ON UPDATE CASCADE ON DELETE CASCADE,
  `first_name` text NOT NULL,
  `last_name` text NOT NULL,
  `stage_name` text,
  `instagram` text,
  `under_16` integer NOT NULL DEFAULT false
);

CREATE INDEX `crew_member_crew_slug_idx` ON `crew_member` (`crew_slug`);
