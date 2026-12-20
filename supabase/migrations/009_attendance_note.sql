-- Attendance confirmation: what change the guest needs.
-- Additive and nullable: existing rows and every existing query keep working.
-- attendance_note: free text the guest sends together with "I need to change or
--                  cancel" (reason + message, max 500 chars). NULL = no detail given.
ALTER TABLE reservations
  ADD COLUMN IF NOT EXISTS attendance_note TEXT
    CHECK (char_length(attendance_note) <= 500);
