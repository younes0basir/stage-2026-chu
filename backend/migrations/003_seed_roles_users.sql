-- ============================================================
-- Migration 003: Seed demo roles & users
-- Run: psql -U <user> -d <db> -f migrations/003_seed_roles_users.sql
-- ============================================================

BEGIN;

-- ── 1. Roles ────────────────────────────────────────────────
INSERT INTO roles (name)
SELECT unnest(ARRAY['Admin', 'Doctor', 'Nurse', 'Receptionist', 'Chief'])
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name IN ('Admin','Doctor','Nurse','Receptionist','Chief'));

-- ── 2. Demo users (password: "password123" for all) ─────────
-- bcrypt hash: $2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i

-- Admin
INSERT INTO users (first_name, last_name, email, phone, password_hash, is_active, is_available)
SELECT 'Admin', 'PICU', 'admin@picu.chu.ma', '+212600000001', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@picu.chu.ma');

-- Receptionist
INSERT INTO users (first_name, last_name, email, phone, password_hash, is_active, is_available)
SELECT 'Fatima', 'Zahra', 'receptionist@picu.chu.ma', '+212600000002', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'receptionist@picu.chu.ma');

-- Doctors (3)
INSERT INTO users (first_name, last_name, email, phone, password_hash, is_active, is_available)
SELECT 'Youssef', 'Benali', 'doctor1@picu.chu.ma', '+212600000003', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'doctor1@picu.chu.ma');

INSERT INTO users (first_name, last_name, email, phone, password_hash, is_active, is_available)
SELECT 'Khadija', 'Amrani', 'doctor2@picu.chu.ma', '+212600000004', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, false
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'doctor2@picu.chu.ma');

INSERT INTO users (first_name, last_name, email, phone, password_hash, is_active, is_available)
SELECT 'Mohamed', 'Idrissi', 'doctor3@picu.chu.ma', '+212600000005', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'doctor3@picu.chu.ma');

-- Nurses (4)
INSERT INTO users (first_name, last_name, email, phone, password_hash, is_active, is_available)
SELECT 'Amina', 'Fassi', 'nurse1@picu.chu.ma', '+212600000006', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'nurse1@picu.chu.ma');

INSERT INTO users (first_name, last_name, email, phone, password_hash, is_active, is_available)
SELECT 'Hassan', 'Ouazzani', 'nurse2@picu.chu.ma', '+212600000007', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'nurse2@picu.chu.ma');

INSERT INTO users (first_name, last_name, email, phone, password_hash, is_active, is_available)
SELECT 'Nadia', 'Bennis', 'nurse3@picu.chu.ma', '+212600000008', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, false
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'nurse3@picu.chu.ma');

INSERT INTO users (first_name, last_name, email, phone, password_hash, is_active, is_available)
SELECT 'Karim', 'Tazi', 'nurse4@picu.chu.ma', '+212600000009', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'nurse4@picu.chu.ma');

-- Chief (1)
INSERT INTO users (first_name, last_name, email, phone, password_hash, is_active, is_available)
SELECT 'Dr. Abdellah', 'Bouayad', 'chief@picu.chu.ma', '+212600000010', '$2b$12$Bfe2MJtTKOVXCmYl.j/dleUrGUfL.Z3ZD8LkUdpj8NyiYkKCr6H3i', true, true
WHERE NOT EXISTS (SELECT 1 FROM users WHERE email = 'chief@picu.chu.ma');

-- ── 3. Assign roles via user_roles ──────────────────────────
DO $$
DECLARE
  v_admin_id INTEGER;
  v_recep_id INTEGER;
  v_doctor1_id INTEGER;
  v_doctor2_id INTEGER;
  v_doctor3_id INTEGER;
  v_nurse1_id INTEGER;
  v_nurse2_id INTEGER;
  v_nurse3_id INTEGER;
  v_nurse4_id INTEGER;
  v_chief_id INTEGER;
  v_role_admin INTEGER;
  v_role_doctor INTEGER;
  v_role_nurse INTEGER;
  v_role_recep INTEGER;
  v_role_chief INTEGER;
BEGIN
  SELECT id INTO v_role_admin FROM roles WHERE name = 'Admin';
  SELECT id INTO v_role_doctor FROM roles WHERE name = 'Doctor';
  SELECT id INTO v_role_nurse FROM roles WHERE name = 'Nurse';
  SELECT id INTO v_role_recep FROM roles WHERE name = 'Receptionist';
  SELECT id INTO v_role_chief FROM roles WHERE name = 'Chief';

  SELECT id INTO v_admin_id FROM users WHERE email = 'admin@picu.chu.ma';
  SELECT id INTO v_recep_id FROM users WHERE email = 'receptionist@picu.chu.ma';
  SELECT id INTO v_doctor1_id FROM users WHERE email = 'doctor1@picu.chu.ma';
  SELECT id INTO v_doctor2_id FROM users WHERE email = 'doctor2@picu.chu.ma';
  SELECT id INTO v_doctor3_id FROM users WHERE email = 'doctor3@picu.chu.ma';
  SELECT id INTO v_nurse1_id FROM users WHERE email = 'nurse1@picu.chu.ma';
  SELECT id INTO v_nurse2_id FROM users WHERE email = 'nurse2@picu.chu.ma';
  SELECT id INTO v_nurse3_id FROM users WHERE email = 'nurse3@picu.chu.ma';
  SELECT id INTO v_nurse4_id FROM users WHERE email = 'nurse4@picu.chu.ma';
  SELECT id INTO v_chief_id FROM users WHERE email = 'chief@picu.chu.ma';

  -- Admin
  INSERT INTO user_roles (user_id, role_id) VALUES (v_admin_id, v_role_admin) ON CONFLICT DO NOTHING;
  -- Receptionist
  INSERT INTO user_roles (user_id, role_id) VALUES (v_recep_id, v_role_recep) ON CONFLICT DO NOTHING;
  -- Doctors
  INSERT INTO user_roles (user_id, role_id) VALUES (v_doctor1_id, v_role_doctor) ON CONFLICT DO NOTHING;
  INSERT INTO user_roles (user_id, role_id) VALUES (v_doctor2_id, v_role_doctor) ON CONFLICT DO NOTHING;
  INSERT INTO user_roles (user_id, role_id) VALUES (v_doctor3_id, v_role_doctor) ON CONFLICT DO NOTHING;
  -- Nurses
  INSERT INTO user_roles (user_id, role_id) VALUES (v_nurse1_id, v_role_nurse) ON CONFLICT DO NOTHING;
  INSERT INTO user_roles (user_id, role_id) VALUES (v_nurse2_id, v_role_nurse) ON CONFLICT DO NOTHING;
  INSERT INTO user_roles (user_id, role_id) VALUES (v_nurse3_id, v_role_nurse) ON CONFLICT DO NOTHING;
  INSERT INTO user_roles (user_id, role_id) VALUES (v_nurse4_id, v_role_nurse) ON CONFLICT DO NOTHING;
  -- Chief
  INSERT INTO user_roles (user_id, role_id) VALUES (v_chief_id, v_role_chief) ON CONFLICT DO NOTHING;
END $$;

COMMIT;
