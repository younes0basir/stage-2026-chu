-- ============================================================
-- Migration 005: Add space hierarchy, staff roles, and seed
-- ============================================================

BEGIN;

-- ── 1. Add parent_resource_id to resources (self-referential) ─
ALTER TABLE resources ADD COLUMN IF NOT EXISTS parent_resource_id INTEGER
  REFERENCES resources(id) ON DELETE SET NULL;

-- ── 2. Add role column to room_doctor_assignments ────────────
ALTER TABLE room_doctor_assignments ADD COLUMN IF NOT EXISTS role VARCHAR(20)
  NOT NULL DEFAULT 'doctor'
  CHECK (role IN ('main_doctor', 'doctor', 'nurse'));

-- Update default for existing records to 'doctor'
UPDATE room_doctor_assignments SET role = 'doctor' WHERE role IS NULL;

-- ── 3. Update trigger to allow nurses ────────────────────────
CREATE OR REPLACE FUNCTION fn_validate_room_doctor_assignment()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
    v_type text;
    v_has_role boolean;
BEGIN
    SELECT lower(coalesce(r.type, ''))
      INTO v_type
      FROM public.resources r
     WHERE r.id = NEW.resource_id;

    IF v_type = '' THEN
        RAISE EXCEPTION 'Resource % introuvable', NEW.resource_id;
    END IF;

    IF v_type NOT IN ('room', 'salle', 'box', 'emergency_space', 'dechoc', 'déchocage', 'dechocage') THEN
        RAISE EXCEPTION 'Resource % n''est pas une salle/espace urgence (type=%)', NEW.resource_id, v_type;
    END IF;

    IF NEW.role = 'nurse' THEN
        SELECT EXISTS (
            SELECT 1
              FROM public.user_roles ur
              JOIN public.roles ro ON ro.id = ur.role_id
             WHERE ur.user_id = NEW.doctor_id
               AND lower(ro.name) = 'nurse'
        ) INTO v_has_role;
    ELSE
        SELECT EXISTS (
            SELECT 1
              FROM public.user_roles ur
              JOIN public.roles ro ON ro.id = ur.role_id
             WHERE ur.user_id = NEW.doctor_id
               AND lower(ro.name) = 'doctor'
        ) INTO v_has_role;
    END IF;

    IF NOT v_has_role THEN
        RAISE EXCEPTION 'Utilisateur % n''a pas le rôle requis (%)', NEW.doctor_id, NEW.role;
    END IF;

    IF NEW.unassigned_at IS NOT NULL AND NEW.unassigned_at < NEW.assigned_at THEN
        RAISE EXCEPTION 'unassigned_at ne peut pas être antérieur à assigned_at';
    END IF;

    RETURN NEW;
END;
$function$;

-- ── 4. Add beds under Espace Réanimation A ───────────
DO $$
DECLARE
  v_rea_id INTEGER;
BEGIN
  SELECT id INTO v_rea_id FROM resources WHERE name = 'Espace Réanimation A';

  INSERT INTO resources (name, type, zone_id, status, parent_resource_id)
  SELECT 'Lit Réa A1', 'bed', 2, 'available', v_rea_id
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa A1');

  INSERT INTO resources (name, type, zone_id, status, parent_resource_id)
  SELECT 'Lit Réa A2', 'bed', 2, 'available', v_rea_id
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa A2');

  INSERT INTO resources (name, type, zone_id, status, parent_resource_id)
  SELECT 'Lit Réa A3', 'bed', 2, 'available', v_rea_id
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa A3');
END $$;

-- ── 5. Update staff assignments with roles ──────────────────
DO $$
DECLARE
  v_admin    INTEGER := 1;  -- Admin PICU
  v_youssef  INTEGER := 3;
  v_mohamed  INTEGER := 5;
  v_amina    INTEGER := 6;
  v_karim    INTEGER := 9;
  v_hassan   INTEGER := 7;
  v_rea_id   INTEGER;
  v_dechoc_id INTEGER;
  v_pedia_id INTEGER;
  v_med_id   INTEGER;
  v_chir_id  INTEGER;
BEGIN

  -- Get resource IDs
  SELECT id INTO v_rea_id FROM resources WHERE name = 'Espace Réanimation A';
  SELECT id INTO v_dechoc_id FROM resources WHERE name = 'Salle Déchoc 1';
  SELECT id INTO v_pedia_id FROM resources WHERE name = 'Salle Pédiatrie 1';
  SELECT id INTO v_med_id FROM resources WHERE name = 'Salle Médecine 1';
  SELECT id INTO v_chir_id FROM resources WHERE name = 'Salle Chirurgie 1';

  -- ── Espace Réanimation A ─────────────────────────
  -- Youssef Benali as main doctor
  DELETE FROM room_doctor_assignments WHERE resource_id = v_rea_id AND doctor_id = v_youssef;
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_rea_id, v_youssef, v_admin, 'main_doctor', 'Médecin responsable espace Réanimation');

  -- Mohamed Idrissi as secondary doctor
  DELETE FROM room_doctor_assignments WHERE resource_id = v_rea_id AND doctor_id = v_mohamed;
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_rea_id, v_mohamed, v_admin, 'doctor', 'Médecin associé Réanimation');

  -- Amina Fassi as nurse
  DELETE FROM room_doctor_assignments WHERE resource_id = v_rea_id AND doctor_id = v_amina;
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_rea_id, v_amina, v_admin, 'nurse', 'Infirmière référente Réanimation');

  -- Karim Tazi as nurse
  DELETE FROM room_doctor_assignments WHERE resource_id = v_rea_id AND doctor_id = v_karim;
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_rea_id, v_karim, v_admin, 'nurse', 'Infirmier Réanimation');

  -- Hassan Ouazzani as nurse (the 2nd available nurse)
  DELETE FROM room_doctor_assignments WHERE resource_id = v_rea_id AND doctor_id = v_hassan;
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_rea_id, v_hassan, v_admin, 'nurse', 'Infirmier Réanimation');

  -- ── Salle Déchoc 1 ──────────────────────────────
  -- Already has Youssef Benali as doctor, update role
  UPDATE room_doctor_assignments SET role = 'main_doctor'
  WHERE resource_id = v_dechoc_id AND doctor_id = v_youssef AND unassigned_at IS NULL;

  -- ── Salle Pédiatrie 1 ──────────────────────────
  -- Already has Mohamed Idrissi, update role
  UPDATE room_doctor_assignments SET role = 'main_doctor'
  WHERE resource_id = v_pedia_id AND doctor_id = v_mohamed AND unassigned_at IS NULL;

  -- ── Salle Médecine 1 ────────────────────────────
  -- Already has Youssef Benali, update role
  UPDATE room_doctor_assignments SET role = 'main_doctor'
  WHERE resource_id = v_med_id AND doctor_id = v_youssef AND unassigned_at IS NULL;

  -- ── Salle Chirurgie 1 ──────────────────────────
  -- Already has Mohamed Idrissi, update role
  UPDATE room_doctor_assignments SET role = 'main_doctor'
  WHERE resource_id = v_chir_id AND doctor_id = v_mohamed AND unassigned_at IS NULL;

END $$;

COMMIT;
