-- ============================================================
-- Migration 013: Fix users and staff assignments
-- This recreates users with known IDs and fixes all staff assignments
-- ============================================================

BEGIN;

-- ── 1. Clear all user-related data ───────────────────────────────
DELETE FROM room_doctor_assignments;
DELETE FROM staff_availability;
DELETE FROM user_roles;
DELETE FROM users;
DELETE FROM roles;

-- ── 2. Reset sequences ───────────────────────────────────────────
SELECT setval('users_id_seq', 1, false);
SELECT setval('roles_id_seq', 1, false);

-- ── 3. Create roles with known IDs ─────────────────────────────────
INSERT INTO roles (id, name) VALUES
(1, 'Admin'),
(2, 'Doctor'),
(3, 'Nurse'),
(4, 'Receptionist'),
(5, 'Chief');

-- ── 4. Create users with known IDs ─────────────────────────────────
-- bcrypt hash for "password123": $2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i
INSERT INTO users (id, first_name, last_name, email, phone, password_hash, is_active, is_available) VALUES
-- Admin
(1, 'Admin', 'PICU', 'admin@picu.chu.ma', '+212600000001', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true),

-- Receptionist
(2, 'Fatima', 'Zahra', 'receptionist@picu.chu.ma', '+212600000002', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true),

-- Doctors
(3, 'Youssef', 'Benali', 'doctor1@picu.chu.ma', '+212600000003', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true),
(4, 'Khadija', 'Amrani', 'doctor2@picu.chu.ma', '+212600000004', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, false),
(5, 'Mohamed', 'Idrissi', 'doctor3@picu.chu.ma', '+212600000005', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true),

-- Nurses
(6, 'Amina', 'Fassi', 'nurse1@picu.chu.ma', '+212600000006', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true),
(7, 'Hassan', 'Ouazzani', 'nurse2@picu.chu.ma', '+212600000007', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true),
(8, 'Nadia', 'Bennis', 'nurse3@picu.chu.ma', '+212600000008', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, false),
(9, 'Karim', 'Tazi', 'nurse4@picu.chu.ma', '+212600000009', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true),

-- Chief
(10, 'Dr. Abdellah', 'Bouayad', 'chief@picu.chu.ma', '+212600000010', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true);

-- ── 5. Assign roles to users ───────────────────────────────────────
INSERT INTO user_roles (user_id, role_id) VALUES
-- Admin
(1, 1),
-- Receptionist
(2, 4),
-- Doctors
(3, 2),
(4, 2),
(5, 2),
-- Nurses
(6, 3),
(7, 3),
(8, 3),
(9, 3),
-- Chief
(10, 5);

-- ── 6. Update consultations with correct doctor IDs ───────────────
UPDATE consultations SET doctor_id = 3 WHERE doctor_id IS NOT NULL;
UPDATE consultations SET doctor_id = 5 WHERE id IN (
  SELECT c.id FROM consultations c 
  JOIN emergency_visits ev ON c.visit_id = ev.id 
  WHERE ev.unique_code IN ('TRI-2024-003', 'TRI-2024-004')
);

-- ── 7. Update prescriptions with correct doctor IDs ────────────────
UPDATE prescriptions SET doctor_id = 3 WHERE doctor_id IS NOT NULL;
UPDATE prescriptions SET doctor_id = 5 WHERE id IN (
  SELECT p.id FROM prescriptions p
  JOIN consultations c ON p.consultation_id = c.id
  JOIN emergency_visits ev ON c.visit_id = ev.id 
  WHERE ev.unique_code IN ('TRI-2024-003')
);

-- ── 8. Update emergency_visits registered_by ─────────────────────
UPDATE emergency_visits SET registered_by = 2 WHERE registered_by IS NOT NULL;

-- ── 9. Update resource_assignments assigned_by ────────────────────
UPDATE resource_assignments SET assigned_by = 1 WHERE assigned_by IS NOT NULL;

-- ── 10. Update nurse_triage nurse_id ───────────────────────────────
UPDATE nurse_triage SET nurse_id = 6 WHERE nurse_id IS NOT NULL;

-- ── 11. Recreate staff assignments with correct user IDs ────────────
DO $$
DECLARE
  v_resource_id INTEGER;
BEGIN
  -- Déchocage assignments
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Déchoc 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'main_doctor', 'Médecin responsable Déchocage');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Déchoc 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'main_doctor', 'Médecin responsable Déchocage');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Espace Réanimation A';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'main_doctor', 'Médecin responsable Réanimation');
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 5, 1, 'doctor', 'Médecin associé Réanimation');
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 6, 1, 'nurse', 'Infirmière référente Réanimation');
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 7, 1, 'nurse', 'Infirmier Réanimation');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Espace Réanimation B';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'main_doctor', 'Médecin responsable Réanimation B');

  -- Médecine assignments
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'main_doctor', 'Médecin référent Médecine');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 5, 1, 'main_doctor', 'Médecin référent Médecine');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 3';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'doctor', 'Médecin associé Médecine');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Médecine A';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 5, 1, 'main_doctor', 'Médecin responsable Box Médecine A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Médecine B';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'main_doctor', 'Médecin responsable Box Médecine B');

  -- Chirurgie assignments
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Chirurgie 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 5, 1, 'main_doctor', 'Médecin référent Chirurgie');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Chirurgie 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 5, 1, 'doctor', 'Médecin associé Chirurgie');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Suture';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 5, 1, 'main_doctor', 'Médecin responsable Suture');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Trauma A';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 5, 1, 'main_doctor', 'Médecin responsable Trauma');

  -- Pédiatrie assignments
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Pédiatrie 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'main_doctor', 'Médecin référent Pédiatrie');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Pédiatrie 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'doctor', 'Médecin associé Pédiatrie');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Pédiatrie A';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'main_doctor', 'Médecin responsable Box Pédiatrie A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Pédiatrie B';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 3, 1, 'main_doctor', 'Médecin responsable Box Pédiatrie B');

  -- Observation assignments (nurses only)
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Observation 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 7, 1, 'nurse', 'Infirmier surveillance Observation');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Observation 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 9, 1, 'nurse', 'Infirmier surveillance Observation');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Observation 3';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 7, 1, 'nurse', 'Infirmier surveillance Observation');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Lit Observation A';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 7, 1, 'nurse', 'Infirmier surveillance Lit A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Lit Observation B';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 9, 1, 'nurse', 'Infirmier surveillance Lit B');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Lit Observation C';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 7, 1, 'nurse', 'Infirmier surveillance Lit C');

  -- Triage assignments
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Triage 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 6, 1, 'nurse', 'Infirmière Triage');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Triage 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, 7, 1, 'nurse', 'Infirmier Triage');
END $$;

-- ── 12. Recreate staff availability with correct user IDs ───────────
DO $$
DECLARE
  v_zone_dechoc INTEGER;
  v_zone_med INTEGER;
  v_zone_pedia INTEGER;
  v_zone_obs INTEGER;
  v_zone_triage INTEGER;
BEGIN
  SELECT id INTO v_zone_dechoc FROM zones WHERE name = 'Déchocage';
  SELECT id INTO v_zone_med FROM zones WHERE name = 'Médecine';
  SELECT id INTO v_zone_pedia FROM zones WHERE name = 'Pédiatrie';
  SELECT id INTO v_zone_obs FROM zones WHERE name = 'Observation';
  SELECT id INTO v_zone_triage FROM zones WHERE name = 'Triage';

  INSERT INTO staff_availability (user_id, status, started_at, zone_id) VALUES
  (3, 'available', NOW() - INTERVAL '8 hours', v_zone_dechoc),
  (5, 'available', NOW() - INTERVAL '6 hours', v_zone_med),
  (6, 'available', NOW() - INTERVAL '7 hours', v_zone_pedia),
  (7, 'available', NOW() - INTERVAL '7 hours', v_zone_obs),
  (9, 'available', NOW() - INTERVAL '6 hours', v_zone_obs),
  (2, 'available', NOW() - INTERVAL '8 hours', v_zone_triage);
END $$;

COMMIT;
