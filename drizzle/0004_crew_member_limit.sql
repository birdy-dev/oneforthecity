CREATE TRIGGER crew_member_limit BEFORE INSERT ON crew_member
WHEN (SELECT count(*) FROM crew_member WHERE crew_id = NEW.crew_id) >= 10
BEGIN
  SELECT RAISE(ABORT, 'crew_full');
END;
