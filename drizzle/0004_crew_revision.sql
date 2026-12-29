ALTER TABLE crew ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;

-- Manager and admin writes both invalidate open editors, including lineup-only edits.
CREATE TRIGGER crew_revision AFTER UPDATE ON crew
WHEN NEW.revision = OLD.revision
BEGIN
  UPDATE crew SET revision = revision + 1 WHERE id = NEW.id;
END;

CREATE TRIGGER crew_member_added AFTER INSERT ON crew_member
BEGIN
  SELECT RAISE(ABORT, 'crew_full') WHERE
    (SELECT count(*) FROM crew_member WHERE crew_id = NEW.crew_id) > 10;
  UPDATE crew SET revision = revision + 1 WHERE id = NEW.crew_id;
END;

CREATE TRIGGER crew_member_changed AFTER UPDATE ON crew_member
BEGIN
  UPDATE crew SET revision = revision + 1 WHERE id IN (OLD.crew_id, NEW.crew_id);
END;

CREATE TRIGGER crew_member_removed AFTER DELETE ON crew_member
BEGIN
  UPDATE crew SET revision = revision + 1 WHERE id = OLD.crew_id;
END;

-- A conditional UPDATE affecting zero rows would let later statements in a D1 batch run.
-- Inserting the editor's snapshot here checks it without persisting an extra record.
CREATE VIEW crew_edit AS SELECT id, revision FROM crew;
CREATE TRIGGER check_crew_edit INSTEAD OF INSERT ON crew_edit
BEGIN
  SELECT RAISE(ABORT, 'crew_missing') WHERE NOT EXISTS (SELECT 1 FROM crew WHERE id = NEW.id);
  SELECT RAISE(ABORT, 'crew_changed') WHERE NOT EXISTS (
    SELECT 1 FROM crew WHERE id = NEW.id AND revision = NEW.revision
  );
END;
