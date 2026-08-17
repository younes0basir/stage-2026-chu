-- ============================================================
-- Migration 001: Add missing columns for full API support
-- Run this script once against your PostgreSQL database
-- ============================================================

-- 1. Add unique_code to emergency_visits (for patient-facing tracking)
ALTER TABLE emergency_visits
  ADD COLUMN IF NOT EXISTS unique_code VARCHAR(20) UNIQUE;

-- 6. Add is_active to patients (for soft delete)
ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

UPDATE emergency_visits
  SET unique_code = 'V' || LPAD(id::TEXT, 6, '0')
  WHERE unique_code IS NULL;

-- Add NOT NULL constraint via sequence for new rows (handled in app)

-- 2. Add ai_accepted to nurse_triage
ALTER TABLE nurse_triage
  ADD COLUMN IF NOT EXISTS ai_accepted BOOLEAN DEFAULT FALSE;

-- 3. Add type to notifications (category of notification)
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS type VARCHAR(50) DEFAULT 'info';

-- 4. Add is_available and current_zone_id to users (for quick availability lookup)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_available BOOLEAN DEFAULT TRUE;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS current_zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL;

-- 5. Add zone_id to emergency_visits (current zone of patient)
ALTER TABLE emergency_visits
  ADD COLUMN IF NOT EXISTS zone_id INTEGER REFERENCES zones(id) ON DELETE SET NULL;

-- ============================================================
-- End of migration 001
-- ============================================================
