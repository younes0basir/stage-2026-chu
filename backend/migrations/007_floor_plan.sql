-- ============================================================
-- Migration 007: Floor plan columns, corridor connections, seeds
-- ============================================================

BEGIN;

-- ── 1. Add floor plan columns to resources ───────────────
ALTER TABLE resources ADD COLUMN IF NOT EXISTS position_x INTEGER DEFAULT 0;
ALTER TABLE resources ADD COLUMN IF NOT EXISTS position_y INTEGER DEFAULT 0;
ALTER TABLE resources ADD COLUMN IF NOT EXISTS width INTEGER DEFAULT 120;
ALTER TABLE resources ADD COLUMN IF NOT EXISTS height INTEGER DEFAULT 80;
ALTER TABLE resources ADD COLUMN IF NOT EXISTS equipment TEXT DEFAULT '';

-- ── 2. Create corridor_connections table ───────────────
CREATE TABLE IF NOT EXISTS corridor_connections (
  id SERIAL PRIMARY KEY,
  from_resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  to_resource_id INTEGER NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
  label VARCHAR(100),
  UNIQUE(from_resource_id, to_resource_id)
);

-- ── 3. Assign positions to existing parent resources ───
-- Layout: 1400×900 canvas
-- Row 0 (y=30):  Triage + Waiting
-- Row 1 (y=170): Déchocage (shock/trauma)
-- Row 2 (y=300): Main consultation rooms
-- Row 3 (y=430): ICU / Réanimation
-- Row 4 (y=560): Observation
-- Row 5 (y=700): Support rooms

DO $$
DECLARE
  rec RECORD;
BEGIN
  -- Triage (id=4 expected)
  UPDATE resources SET position_x=40, position_y=30, width=180, height=100, equipment='Monitor, Defibrillator, ECG'
  WHERE lower(name) LIKE '%triage%' OR lower(name) LIKE '%tri%'
     OR (id IN (SELECT id FROM resources WHERE type='emergency_space' AND zone_id=1 LIMIT 1));

  -- Waiting area
  UPDATE resources SET position_x=260, position_y=30, width=200, height=100, equipment='Chairs, TV, Water dispenser'
  WHERE lower(name) LIKE '%wait%' OR lower(name) LIKE '%attent%';

  -- Déchocage rooms (zone 2)
  FOR rec IN SELECT id, name FROM resources WHERE parent_resource_id IS NULL AND (type IN ('dechoc', 'déchocage') OR zone_id=2) ORDER BY name LOOP
    IF rec.name LIKE '%1%' OR rec.name LIKE '%A%' THEN
      UPDATE resources SET position_x=40, position_y=170, width=160, height=110, equipment='Monitor, Ventilator, Defibrillator, Suction' WHERE id=rec.id;
    ELSIF rec.name LIKE '%2%' OR rec.name LIKE '%B%' THEN
      UPDATE resources SET position_x=220, position_y=170, width=160, height=110, equipment='Monitor, Ventilator, Defibrillator, Ultrasound' WHERE id=rec.id;
    ELSIF rec.name LIKE '%3%' OR rec.name LIKE '%C%' THEN
      UPDATE resources SET position_x=400, position_y=170, width=160, height=110, equipment='Monitor, Ventilator' WHERE id=rec.id;
    ELSE
      UPDATE resources SET position_x=40, position_y=170, width=160, height=110 WHERE id=rec.id;
    END IF;
  END LOOP;

  -- Médecine room (zone 4)
  UPDATE resources SET position_x=40, position_y=300, width=170, height=110, equipment='Monitor, ECG, Ultrasound'
  WHERE parent_resource_id IS NULL AND zone_id=4;

  -- Chirurgie room (zone 5)
  UPDATE resources SET position_x=230, position_y=300, width=170, height=110, equipment='Monitor, Surgical lights, Defibrillator'
  WHERE parent_resource_id IS NULL AND zone_id=5;

  -- Pédiatrie (zone 3)
  UPDATE resources SET position_x=420, position_y=300, width=170, height=110, equipment='Monitor, Pediatric instruments, Toys'
  WHERE parent_resource_id IS NULL AND zone_id=3;

  -- Réanimation / ICU (often same as Déchocage zone, or special)
  FOR rec IN SELECT id, name FROM resources WHERE parent_resource_id IS NULL
    AND (lower(name) LIKE '%réanim%' OR lower(name) LIKE '%réa%' OR lower(name) LIKE '%icu%' OR lower(name) LIKE '%reanim%') LOOP
    IF rec.name LIKE '%A%' OR rec.name LIKE '%1%' THEN
      UPDATE resources SET position_x=40, position_y=430, width=170, height=110, equipment='Monitor, Ventilator, Dialysis, Infusion pump' WHERE id=rec.id;
    ELSIF rec.name LIKE '%B%' OR rec.name LIKE '%2%' THEN
      UPDATE resources SET position_x=230, position_y=430, width=170, height=110, equipment='Monitor, Ventilator, Infusion pump' WHERE id=rec.id;
    ELSE
      UPDATE resources SET position_x=40, position_y=430, width=170, height=110 WHERE id=rec.id;
    END IF;
  END LOOP;

  -- Observation (zone 6)
  UPDATE resources SET position_x=40, position_y=560, width=200, height=110, equipment='Monitor, Oxygen, Call button'
  WHERE parent_resource_id IS NULL AND zone_id=6;

  -- Any remaining parent resources get auto-positioned
  FOR rec IN SELECT id, row_number() OVER (ORDER BY id) AS rn
    FROM resources WHERE parent_resource_id IS NULL AND COALESCE(position_x,0)=0 AND COALESCE(position_y,0)=0
    AND type NOT IN ('bed', 'lit') LOOP
    UPDATE resources SET position_x=40+(rec.rn-1)*150, position_y=700, width=130, height=80 WHERE id=rec.id;
  END LOOP;

  -- Beds: auto-position inside their parent in a grid (relative coords stored as absolute)
  -- We store beds with absolute coords, but they'll be rendered inside parent divs
  FOR rec IN SELECT r.id, pr.position_x AS px, pr.position_y AS py, pr.width AS pw, pr.height AS ph,
    row_number() OVER (PARTITION BY r.parent_resource_id ORDER BY r.id) AS seq,
    (SELECT COUNT(*) FROM resources c WHERE c.parent_resource_id = r.parent_resource_id) AS cnt
    FROM resources r JOIN resources pr ON pr.id = r.parent_resource_id
    WHERE r.parent_resource_id IS NOT NULL AND (r.position_x IS NULL OR r.position_x = 0) LOOP
    -- Place beds in a 2-column grid inside parent
    UPDATE resources SET
      position_x = rec.px + 10 + ((rec.seq-1) % 2) * (rec.pw/2 - 15),
      position_y = rec.py + 35 + floor((rec.seq-1)/2) * 30,
      width = rec.pw/2 - 20,
      height = 25
    WHERE id = rec.id;
  END LOOP;

END $$;

-- ── 4. Create corridor connections ──────────────────────
-- These define patient flow between rooms based on names
DO $$
DECLARE
  v_triage_id INTEGER;
  v_waiting_id INTEGER;
  v_dechoc1_id INTEGER;
  v_dechoc2_id INTEGER;
  v_med_id INTEGER;
  v_chir_id INTEGER;
  v_ped_id INTEGER;
  v_rea_id INTEGER;
  v_obs_id INTEGER;
BEGIN
  -- Find rooms by name patterns
  SELECT id INTO v_triage_id FROM resources WHERE lower(name) LIKE '%triage%' OR lower(name) LIKE '%tri%' LIMIT 1;
  SELECT id INTO v_waiting_id FROM resources WHERE lower(name) LIKE '%wait%' OR lower(name) LIKE '%attent%' LIMIT 1;
  SELECT id INTO v_dechoc1_id FROM resources WHERE (type IN ('dechoc', 'déchocage') OR zone_id=2) AND parent_resource_id IS NULL ORDER BY id LIMIT 1;
  SELECT id INTO v_dechoc2_id FROM resources WHERE (type IN ('dechoc', 'déchocage') OR zone_id=2) AND parent_resource_id IS NULL ORDER BY id OFFSET 1 LIMIT 1;
  SELECT id INTO v_med_id FROM resources WHERE parent_resource_id IS NULL AND zone_id=4 LIMIT 1;
  SELECT id INTO v_chir_id FROM resources WHERE parent_resource_id IS NULL AND zone_id=5 LIMIT 1;
  SELECT id INTO v_ped_id FROM resources WHERE parent_resource_id IS NULL AND zone_id=3 LIMIT 1;
  SELECT id INTO v_rea_id FROM resources WHERE parent_resource_id IS NULL AND (lower(name) LIKE '%réanim%' OR lower(name) LIKE '%réa%' OR lower(name) LIKE '%icu%') LIMIT 1;
  SELECT id INTO v_obs_id FROM resources WHERE parent_resource_id IS NULL AND zone_id=6 LIMIT 1;

  -- Triage → Waiting
  IF v_triage_id IS NOT NULL AND v_waiting_id IS NOT NULL THEN
    INSERT INTO corridor_connections (from_resource_id, to_resource_id, label)
    VALUES (v_triage_id, v_waiting_id, 'Triage completed')
    ON CONFLICT DO NOTHING;
  END IF;

  -- Waiting → Consultation rooms
  IF v_waiting_id IS NOT NULL AND v_med_id IS NOT NULL THEN
    INSERT INTO corridor_connections (from_resource_id, to_resource_id, label)
    VALUES (v_waiting_id, v_med_id, 'Consultation') ON CONFLICT DO NOTHING;
  END IF;

  IF v_waiting_id IS NOT NULL AND v_chir_id IS NOT NULL THEN
    INSERT INTO corridor_connections (from_resource_id, to_resource_id, label)
    VALUES (v_waiting_id, v_chir_id, 'Consultation') ON CONFLICT DO NOTHING;
  END IF;

  IF v_waiting_id IS NOT NULL AND v_ped_id IS NOT NULL THEN
    INSERT INTO corridor_connections (from_resource_id, to_resource_id, label)
    VALUES (v_waiting_id, v_ped_id, 'Consultation') ON CONFLICT DO NOTHING;
  END IF;

  -- Déchocage → ICU
  IF v_dechoc1_id IS NOT NULL AND v_rea_id IS NOT NULL THEN
    INSERT INTO corridor_connections (from_resource_id, to_resource_id, label)
    VALUES (v_dechoc1_id, v_rea_id, 'Critical care') ON CONFLICT DO NOTHING;
  END IF;

  IF v_dechoc2_id IS NOT NULL AND v_rea_id IS NOT NULL THEN
    INSERT INTO corridor_connections (from_resource_id, to_resource_id, label)
    VALUES (v_dechoc2_id, v_rea_id, 'Critical care') ON CONFLICT DO NOTHING;
  END IF;

  -- Consultation rooms → Observation
  IF v_med_id IS NOT NULL AND v_obs_id IS NOT NULL THEN
    INSERT INTO corridor_connections (from_resource_id, to_resource_id, label)
    VALUES (v_med_id, v_obs_id, 'Observation') ON CONFLICT DO NOTHING;
  END IF;

  IF v_chir_id IS NOT NULL AND v_obs_id IS NOT NULL THEN
    INSERT INTO corridor_connections (from_resource_id, to_resource_id, label)
    VALUES (v_chir_id, v_obs_id, 'Observation') ON CONFLICT DO NOTHING;
  END IF;

  -- ICU → Observation
  IF v_rea_id IS NOT NULL AND v_obs_id IS NOT NULL THEN
    INSERT INTO corridor_connections (from_resource_id, to_resource_id, label)
    VALUES (v_rea_id, v_obs_id, 'Step down') ON CONFLICT DO NOTHING;
  END IF;

  -- Déchocage → Chirurgie (trauma surgery)
  IF v_dechoc1_id IS NOT NULL AND v_chir_id IS NOT NULL THEN
    INSERT INTO corridor_connections (from_resource_id, to_resource_id, label)
    VALUES (v_dechoc1_id, v_chir_id, 'Emergency surgery') ON CONFLICT DO NOTHING;
  END IF;

END $$;

COMMIT;
