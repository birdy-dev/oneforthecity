-- Check the final lineup, including member changes made earlier in the same batch.
CREATE TRIGGER crew_registration_size BEFORE UPDATE OF status, categories ON crew
WHEN NEW.status = 'submitted'
  AND (SELECT count(*) FROM crew_member WHERE crew_id = NEW.id) NOT BETWEEN 5 AND 10
BEGIN
  SELECT RAISE(ABORT, 'crew_registration_size');
END;
