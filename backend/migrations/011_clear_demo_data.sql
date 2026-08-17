-- ============================================================
-- Migration 011: Clear all demo data (except users and roles)
-- This removes all fictitious data to prepare for realistic demo data
-- ============================================================

BEGIN;

-- ── 1. Clear dependent tables in correct order (foreign key constraints) ──
DELETE FROM prescription_items;
DELETE FROM prescriptions;
DELETE FROM consultations;
DELETE FROM queue;
DELETE FROM resource_assignments;
DELETE FROM room_doctor_assignments;
DELETE FROM ai_triage;
DELETE FROM nurse_triage;
DELETE FROM visit_symptoms;
DELETE FROM patient_event_logs;
DELETE FROM notifications;
DELETE FROM emergency_visits;
DELETE FROM patients;
DELETE FROM staff_availability;
DELETE FROM audit_logs;

-- ── 2. Clear resources (will be recreated with realistic data) ──
DELETE FROM resources;

-- ── 3. Clear symptoms (will be recreated with realistic data) ──
DELETE FROM symptoms;

-- ── 4. Reset sequences to avoid ID conflicts ──
-- Note: We keep users and roles, so we don't reset those sequences
SELECT setval('prescription_items_id_seq', 1, false);
SELECT setval('prescriptions_id_seq', 1, false);
SELECT setval('consultations_id_seq', 1, false);
SELECT setval('queue_id_seq', 1, false);
SELECT setval('resource_assignments_id_seq', 1, false);
SELECT setval('room_doctor_assignments_id_seq', 1, false);
SELECT setval('ai_triage_id_seq', 1, false);
SELECT setval('nurse_triage_id_seq', 1, false);
SELECT setval('emergency_visits_id_seq', 1, false);
SELECT setval('patients_id_seq', 1, false);
SELECT setval('staff_availability_id_seq', 1, false);
SELECT setval('audit_logs_id_seq', 1, false);
SELECT setval('patient_event_logs_id_seq', 1, false);
SELECT setval('notifications_id_seq', 1, false);
SELECT setval('resources_id_seq', 1, false);
SELECT setval('symptoms_id_seq', 1, false);

COMMIT;
