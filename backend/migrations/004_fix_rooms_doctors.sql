-- ============================================================
-- Migration 004: Fix room/doctor assignments with real doctors
-- ============================================================

BEGIN;

-- ── 1. Clear all old room_doctor_assignments ────────────────
DELETE FROM room_doctor_assignments;

-- ── 2. Assign real doctors to rooms ─────────────────────────
-- Doctors available:
--   Youssef Benali   (id=8, zone Médecine)
--   Mohamed Idrissi  (id=10, zone Chirurgie)
--   Khadija Amrani   (id=9, is_available=false → inactive, no assignment)
-- Chief (id=15) is supervisor, not assigned to a specific room.

DO $$
DECLARE
  v_youssef   INTEGER := 8;   -- Youssef Benali
  v_mohamed   INTEGER := 10;  -- Mohamed Idrissi
  v_admin     INTEGER := 6;   -- Admin PICU (assigned_by)
  v_med_id    INTEGER;       -- Salle Médecine 1
  v_chir_id   INTEGER;       -- Salle Chirurgie 1
  v_dechoc_id INTEGER;       -- Salle Déchoc 1
  v_pedia_id  INTEGER;       -- Salle Pédiatrie 1
BEGIN

  -- Get actual resource IDs
  SELECT id INTO v_dechoc_id FROM resources WHERE name = 'Salle Déchoc 1';
  SELECT id INTO v_med_id FROM resources WHERE name = 'Salle Médecine 1';
  SELECT id INTO v_chir_id FROM resources WHERE name = 'Salle Chirurgie 1';
  SELECT id INTO v_pedia_id FROM resources WHERE name = 'Salle Pédiatrie 1';

  -- Youssef Benali → Salle Médecine 1 (zone Médecine)
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, notes)
  VALUES (v_med_id, v_youssef, v_admin, 'Médecin référent zone Médecine');

  -- Mohamed Idrissi → Salle Chirurgie 1 (zone Chirurgie)
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, notes)
  VALUES (v_chir_id, v_mohamed, v_admin, 'Médecin référent zone Chirurgie');

  -- Youssef Benali → Salle Déchoc 1 (zone Déchocage, rotation)
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, notes)
  VALUES (v_dechoc_id, v_youssef, v_admin, 'Garde déchocage');

  -- Mohamed Idrissi → Salle Pédiatrie 1 (zone Pédiatrie)
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, notes)
  VALUES (v_pedia_id, v_mohamed, v_admin, 'Médecin référent zone Pédiatrie');

  -- Salle Observation 1 → no doctor assigned (surveillance infirmière)
  -- Espace Réanimation A → no doctor assigned (géré par équipe déchocage)

END $$;

-- ── 4. Create active demo visits for realism ────────────────
-- We need a few in-treatment visits so the occupied status makes sense.
-- First, create visits that are in_treatment with zone assignments, then
-- assign them to rooms, create resource assignments and consultations.

DO $$
DECLARE
  v_patient_a INTEGER;
  v_patient_b INTEGER;
  v_visit_a   INTEGER;
  v_visit_b   INTEGER;
  v_admin_id  INTEGER := 6;  -- Admin PICU
  v_youssef   INTEGER := 8;
  v_mohamed   INTEGER := 10;
  v_ra_id     INTEGER;
  v_med_id    INTEGER;
  v_chir_id   INTEGER;
  v_zone_med  INTEGER;
  v_zone_chir INTEGER;
BEGIN

  -- Get resource IDs
  SELECT id INTO v_med_id FROM resources WHERE name = 'Salle Médecine 1';
  SELECT id INTO v_chir_id FROM resources WHERE name = 'Salle Chirurgie 1';
  SELECT id INTO v_zone_med FROM zones WHERE name = 'Médecine';
  SELECT id INTO v_zone_chir FROM zones WHERE name = 'Chirurgie';

  -- Create 2 patients if they don't exist (using national_id to avoid dupes)
  INSERT INTO patients (first_name, last_name, birth_date, gender, phone, national_id)
  SELECT 'Ahmed', 'Bennani', '1985-03-15', 'M', '+212611111111', 'AHM-BEN-850315'
  WHERE NOT EXISTS (SELECT 1 FROM patients WHERE national_id = 'AHM-BEN-850315')
  RETURNING id INTO v_patient_a;

  IF v_patient_a IS NULL THEN
    SELECT id INTO v_patient_a FROM patients WHERE national_id = 'AHM-BEN-850315';
  END IF;

  INSERT INTO patients (first_name, last_name, birth_date, gender, phone, national_id)
  SELECT 'Saida', 'El Fassi', '1992-07-22', 'F', '+212622222222', 'SAI-ELF-920722'
  WHERE NOT EXISTS (SELECT 1 FROM patients WHERE national_id = 'SAI-ELF-920722')
  RETURNING id INTO v_patient_b;

  IF v_patient_b IS NULL THEN
    SELECT id INTO v_patient_b FROM patients WHERE national_id = 'SAI-ELF-920722';
  END IF;

  -- Create in-treatment visits for today
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id)
  VALUES (v_patient_a, NOW() - INTERVAL '45 minutes', 'Self', 'Douleur abdominale aiguë', 'in_treatment', 7, v_zone_med)
  RETURNING id INTO v_visit_a;

  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id)
  VALUES (v_patient_b, NOW() - INTERVAL '30 minutes', 'Ambulance', 'Traumatisme crânien léger', 'in_treatment', 7, v_zone_chir)
  RETURNING id INTO v_visit_b;

  -- Assign resources to the visits (populate resource_assignments)
  -- Ahmed → Salle Médecine 1
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_a, v_med_id, v_admin_id, NOW() - INTERVAL '40 minutes')
  RETURNING id INTO v_ra_id;

  -- Create consultation for Ahmed with Youssef Benali
  INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, diagnosis, notes, started_at)
  VALUES (v_visit_a, v_youssef, v_ra_id, 'Colique néphrétique suspectée', 'Patient conscient, douleur EVA 7/10. Tension artérielle normale. En attente bilan sanguin.', NOW() - INTERVAL '35 minutes');

  -- Mark Salle Médecine 1 as occupied
  UPDATE resources SET status = 'occupied' WHERE id = v_med_id;

  -- Saida → Salle Chirurgie 1
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_b, v_chir_id, v_admin_id, NOW() - INTERVAL '25 minutes')
  RETURNING id INTO v_ra_id;

  -- Create consultation for Saida with Mohamed Idrissi
  INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, diagnosis, notes, started_at)
  VALUES (v_visit_b, v_mohamed, v_ra_id, 'Commotion cérébrale légère', 'Patient conscient, Glasgow 15/15. Scanner crânien normal. Surveillance 24h recommandée.', NOW() - INTERVAL '20 minutes');

  -- Mark Salle Chirurgie 1 as occupied
  UPDATE resources SET status = 'occupied' WHERE id = v_chir_id;

END $$;

COMMIT;
