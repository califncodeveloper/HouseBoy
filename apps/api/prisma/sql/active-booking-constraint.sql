-- Run after `prisma db push` / schema changes (prisma cannot express a generated column).
-- Guarantees at most one offered/accepted assignment per booking (the race backstop for job claiming).
-- Safe to re-run: it rebuilds the column only if it is not already a generated column.
SET @is_generated = (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'booking_assignments'
    AND column_name = 'active_booking_id' AND generation_expression <> '');
-- One statement per step: TiDB cannot drop and re-add a column in the same ALTER.
SET @d1 = IF(@is_generated > 0, 'SELECT 1', 'ALTER TABLE booking_assignments DROP INDEX uq_ba_active_booking');
PREPARE s1 FROM @d1; EXECUTE s1; DEALLOCATE PREPARE s1;
SET @d2 = IF(@is_generated > 0, 'SELECT 1', 'ALTER TABLE booking_assignments DROP COLUMN active_booking_id');
PREPARE s2 FROM @d2; EXECUTE s2; DEALLOCATE PREPARE s2;
SET @d3 = IF(@is_generated > 0, 'SELECT 1', 'ALTER TABLE booking_assignments ADD COLUMN active_booking_id VARCHAR(36) GENERATED ALWAYS AS (IF(status IN (''offered'',''accepted''), booking_id, NULL)) VIRTUAL');
PREPARE s3 FROM @d3; EXECUTE s3; DEALLOCATE PREPARE s3;
SET @d4 = IF(@is_generated > 0, 'SELECT 1', 'ALTER TABLE booking_assignments ADD UNIQUE INDEX uq_ba_active_booking (active_booking_id)');
PREPARE s4 FROM @d4; EXECUTE s4; DEALLOCATE PREPARE s4;
