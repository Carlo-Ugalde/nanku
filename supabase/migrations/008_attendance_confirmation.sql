-- Attendance confirmation campaign (Dec 2026 holidays).
-- Additive and nullable: existing rows and every existing query keep working.
-- attendance_status: NULL = never answered, 'confirmed' = "yes, we'll be there",
--                    'needs_change' = "I need to change or cancel" (staff follows up).
ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS attendance_status TEXT
    CHECK (attendance_status IN ('confirmed', 'needs_change')),
  ADD COLUMN IF NOT EXISTS attendance_responded_at TIMESTAMPTZ;
