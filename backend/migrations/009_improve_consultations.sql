-- ============================================================
-- Migration 009: Improve consultations table for tracking past cases
-- Adds nurse_id, outcome, follow-up tracking, and indexes for better querying
-- ============================================================

BEGIN;

-- ── 1. Add nurse_id to consultations ─────────────────────────
ALTER TABLE consultations
  ADD COLUMN IF NOT EXISTS nurse_id INTEGER REFERENCES users(id) ON DELETE SET NULL;

-- ── 2. Add outcome and follow-up fields ───────────────────────
ALTER TABLE consultations
  ADD COLUMN IF NOT EXISTS outcome VARCHAR(100) DEFAULT 'ongoing'
  CHECK (outcome IN ('ongoing', 'discharged', 'admitted', 'transferred', 'referred', 'deceased'));

ALTER TABLE consultations
  ADD COLUMN IF NOT EXISTS follow_up_required BOOLEAN DEFAULT false;

ALTER TABLE consultations
  ADD COLUMN IF NOT EXISTS follow_up_date DATE;

ALTER TABLE consultations
  ADD COLUMN IF NOT EXISTS follow_up_notes TEXT;

ALTER TABLE consultations
  ADD COLUMN IF NOT EXISTS severity VARCHAR(20) DEFAULT 'moderate'
  CHECK (severity IN ('mild', 'moderate', 'severe', 'critical'));

-- ── 3. Add indexes for querying past cases ───────────────────
CREATE INDEX IF NOT EXISTS idx_consultations_doctor_id ON consultations(doctor_id);
CREATE INDEX IF NOT EXISTS idx_consultations_nurse_id ON consultations(nurse_id);
CREATE INDEX IF NOT EXISTS idx_consultations_started_at ON consultations(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_consultations_outcome ON consultations(outcome);
CREATE INDEX IF NOT EXISTS idx_consultations_severity ON consultations(severity);

-- ── 4. Add composite index for doctor + date queries ──────────
CREATE INDEX IF NOT EXISTS idx_consultations_doctor_date ON consultations(doctor_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_consultations_nurse_date ON consultations(nurse_id, started_at DESC);

-- ── 5. Update existing consultations with default values ──────
UPDATE consultations
SET outcome = 'discharged'
WHERE ended_at IS NOT NULL AND outcome IS NULL OR outcome = 'ongoing';

UPDATE consultations
SET severity = 'moderate'
WHERE severity IS NULL;

COMMIT;
