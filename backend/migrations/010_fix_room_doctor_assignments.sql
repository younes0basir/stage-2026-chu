-- ============================================================
-- Migration 010: Fix room/doctor assignments with correct user IDs
-- This migration fixes the issue where doctors were assigned incorrectly
-- and nurses appeared as main doctors due to hardcoded user IDs
-- ============================================================

BEGIN;

-- ── 1. Clear all existing room_doctor_assignments ────────────────
DELETE FROM room_doctor_assignments;

-- ── 2. Assign doctors to rooms using dynamic user lookup ───────────
DO $$
DECLARE
  v_admin_id INTEGER;
  v_youssef_id INTEGER;
  v_mohamed_id INTEGER;
  v_khadija_id INTEGER;
  v_amina_id INTEGER;
  v_hassan_id INTEGER;
  v_nadia_id INTEGER;
  v_karim_id INTEGER;
  
  v_dechoc_id INTEGER;
  v_med_id INTEGER;
  v_chir_id INTEGER;
  v_pedia_id INTEGER;
  v_obs_id INTEGER;
  v_rea_id INTEGER;
BEGIN
  -- Get user IDs by email (dynamic lookup)
  SELECT id INTO v_admin_id FROM users WHERE email = 'admin@picu.chu.ma';
  SELECT id INTO v_youssef_id FROM users WHERE email = 'doctor1@picu.chu.ma';
  SELECT id INTO v_mohamed_id FROM users WHERE email = 'doctor3@picu.chu.ma';
  SELECT id INTO v_khadija_id FROM users WHERE email = 'doctor2@picu.chu.ma';
  SELECT id INTO v_amina_id FROM users WHERE email = 'nurse1@picu.chu.ma';
  SELECT id INTO v_hassan_id FROM users WHERE email = 'nurse2@picu.chu.ma';
  SELECT id INTO v_nadia_id FROM users WHERE email = 'nurse3@picu.chu.ma';
  SELECT id INTO v_karim_id FROM users WHERE email = 'nurse4@picu.chu.ma';
  
  -- Get resource IDs
  SELECT id INTO v_dechoc_id FROM resources WHERE name = 'Salle Déchoc 1';
  SELECT id INTO v_med_id FROM resources WHERE name = 'Salle Médecine 1';
  SELECT id INTO v_chir_id FROM resources WHERE name = 'Salle Chirurgie 1';
  SELECT id INTO v_pedia_id FROM resources WHERE name = 'Salle Pédiatrie 1';
  SELECT id INTO v_obs_id FROM resources WHERE name = 'Salle Observation 1';
  SELECT id INTO v_rea_id FROM resources WHERE name = 'Espace Réanimation A';
  
  -- ── Salle Déchoc 1 ────────────────────────────────────────
  -- Youssef Benali as main doctor
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_dechoc_id, v_youssef_id, v_admin_id, 'main_doctor', 'Médecin responsable zone Déchocage');
  
  -- ── Salle Médecine 1 ───────────────────────────────────────
  -- Youssef Benali as main doctor
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_med_id, v_youssef_id, v_admin_id, 'main_doctor', 'Médecin référent zone Médecine');
  
  -- ── Salle Chirurgie 1 ──────────────────────────────────────
  -- Mohamed Idrissi as main doctor
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_chir_id, v_mohamed_id, v_admin_id, 'main_doctor', 'Médecin référent zone Chirurgie');
  
  -- ── Salle Pédiatrie 1 ──────────────────────────────────────
  -- Mohamed Idrissi as main doctor
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_pedia_id, v_mohamed_id, v_admin_id, 'main_doctor', 'Médecin référent zone Pédiatrie');
  
  -- ── Salle Observation 1 ────────────────────────────────────
  -- No main doctor assigned (surveillance infirmière)
  -- Assign Hassan Ouazzani as nurse
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_obs_id, v_hassan_id, v_admin_id, 'nurse', 'Infirmier surveillance Observation');
  
  -- ── Espace Réanimation A ────────────────────────────────────
  -- Youssef Benali as main doctor
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_rea_id, v_youssef_id, v_admin_id, 'main_doctor', 'Médecin responsable espace Réanimation');
  
  -- Mohamed Idrissi as secondary doctor
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_rea_id, v_mohamed_id, v_admin_id, 'doctor', 'Médecin associé Réanimation');
  
  -- Amina Fassi as nurse
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_rea_id, v_amina_id, v_admin_id, 'nurse', 'Infirmière référente Réanimation');
  
  -- Karim Tazi as nurse
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_rea_id, v_karim_id, v_admin_id, 'nurse', 'Infirmier Réanimation');
  
END $$;

COMMIT;
