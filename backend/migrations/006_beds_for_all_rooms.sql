-- ============================================================
-- Migration 006: Link existing beds as room children + add more
-- ============================================================

BEGIN;

-- ── 1. Link existing standalone beds to their room ──────────
DO $$
DECLARE
  v_dechoc_id INTEGER;
  v_pedia_id INTEGER;
  v_med_id INTEGER;
  v_chir_id INTEGER;
  v_obs_id INTEGER;
BEGIN
  SELECT id INTO v_dechoc_id FROM resources WHERE name = 'Salle Déchoc 1';
  SELECT id INTO v_pedia_id FROM resources WHERE name = 'Salle Pédiatrie 1';
  SELECT id INTO v_med_id FROM resources WHERE name = 'Salle Médecine 1';
  SELECT id INTO v_chir_id FROM resources WHERE name = 'Salle Chirurgie 1';
  SELECT id INTO v_obs_id FROM resources WHERE name = 'Salle Observation 1';

  UPDATE resources SET parent_resource_id = v_dechoc_id WHERE name = 'Lit Déchoc 01' AND parent_resource_id IS NULL;
  UPDATE resources SET parent_resource_id = v_pedia_id WHERE name = 'Lit Pédiatrie 01' AND parent_resource_id IS NULL;
  UPDATE resources SET parent_resource_id = v_med_id WHERE name = 'Lit Médecine 01' AND parent_resource_id IS NULL;
  UPDATE resources SET parent_resource_id = v_chir_id WHERE name = 'Lit Chirurgie 01' AND parent_resource_id IS NULL;
  UPDATE resources SET parent_resource_id = v_obs_id WHERE name = 'Lit Observation 01' AND parent_resource_id IS NULL;
END $$;

-- ── 2. Add extra beds where needed ──────────────────────────
DO $$
DECLARE
  v_dechoc_id INTEGER;
  v_pedia_id INTEGER;
  v_med_id INTEGER;
  v_chir_id INTEGER;
  v_obs_id INTEGER;
  v_zone_dechoc INTEGER;
  v_zone_pedia INTEGER;
  v_zone_med INTEGER;
  v_zone_chir INTEGER;
  v_zone_obs INTEGER;
BEGIN
  SELECT id INTO v_dechoc_id FROM resources WHERE name = 'Salle Déchoc 1';
  SELECT id INTO v_pedia_id FROM resources WHERE name = 'Salle Pédiatrie 1';
  SELECT id INTO v_med_id FROM resources WHERE name = 'Salle Médecine 1';
  SELECT id INTO v_chir_id FROM resources WHERE name = 'Salle Chirurgie 1';
  SELECT id INTO v_obs_id FROM resources WHERE name = 'Salle Observation 1';

  SELECT zone_id INTO v_zone_dechoc FROM resources WHERE name = 'Salle Déchoc 1';
  SELECT zone_id INTO v_zone_pedia FROM resources WHERE name = 'Salle Pédiatrie 1';
  SELECT zone_id INTO v_zone_med FROM resources WHERE name = 'Salle Médecine 1';
  SELECT zone_id INTO v_zone_chir FROM resources WHERE name = 'Salle Chirurgie 1';
  SELECT zone_id INTO v_zone_obs FROM resources WHERE name = 'Salle Observation 1';

  -- Salle Déchoc 1 → 2 more beds
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id)
  SELECT n, 'bed', v_zone_dechoc, 'available', v_dechoc_id
  FROM unnest(ARRAY['Lit Déchoc 02', 'Lit Déchoc 03']) n
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = n);

  -- Salle Pédiatrie 1 → 1 more bed
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id)
  SELECT 'Lit Pédiatrie 02', 'bed', v_zone_pedia, 'available', v_pedia_id
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Pédiatrie 02');

  -- Salle Médecine 1 → 2 more beds
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id)
  SELECT n, 'bed', v_zone_med, 'available', v_med_id
  FROM unnest(ARRAY['Lit Médecine 02', 'Lit Médecine 03']) n
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = n);

  -- Salle Chirurgie 1 → 1 more bed
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id)
  SELECT 'Lit Chirurgie 02', 'bed', v_zone_chir, 'available', v_chir_id
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Chirurgie 02');

  -- Salle Observation 1 → 1 more bed
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id)
  SELECT 'Lit Observation 02', 'bed', v_zone_obs, 'available', v_obs_id
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Observation 02');
END $$;

COMMIT;
