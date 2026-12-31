ALTER TABLE crew ADD COLUMN photo_updated_at INTEGER;
ALTER TABLE crew ADD COLUMN photo_lock_until INTEGER;
ALTER TABLE crew_member ADD COLUMN photo_updated_at INTEGER;
ALTER TABLE crew_member ADD COLUMN photo_lock_until INTEGER;

-- Keep cleanup work in the same transaction as deletion, including cascades.
CREATE TABLE pending_photo_deletion (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  crew_id TEXT NOT NULL,
  member_id TEXT
);

CREATE TRIGGER delete_crew_photo
AFTER DELETE ON crew
WHEN OLD.photo_updated_at IS NOT NULL OR OLD.photo_lock_until IS NOT NULL
BEGIN
  INSERT INTO pending_photo_deletion (crew_id) VALUES (OLD.id);
END;

CREATE TRIGGER delete_member_photo
AFTER DELETE ON crew_member
WHEN OLD.photo_updated_at IS NOT NULL OR OLD.photo_lock_until IS NOT NULL
BEGIN
  INSERT INTO pending_photo_deletion (crew_id, member_id) VALUES (OLD.crew_id, OLD.id);
END;
