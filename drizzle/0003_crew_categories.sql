ALTER TABLE `crew` ADD COLUMN `categories` text NOT NULL DEFAULT '[]';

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
