-- ============================================================
-- Migration 014: Add beds under rooms for proper occupancy display
-- This adds beds as child resources to each room so occupancy calculations work
-- ============================================================

BEGIN;

-- ── 1. Add beds under Déchocage rooms ─────────────────────────────
DO $$
DECLARE
  v_resource_id INTEGER;
BEGIN
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Déchoc 1';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Déchoc 1', 'bed', 2, 'available', v_resource_id, 1, 50, 200, 60, 40, 'Monitor, Oxygène, Aspirateur'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Déchoc 1');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Déchoc 2';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Déchoc 2', 'bed', 2, 'available', v_resource_id, 1, 50, 200, 60, 40, 'Monitor, Oxygène, Aspirateur'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Déchoc 2');
END $$;

-- ── 2. Add beds under Réanimation spaces ───────────────────────────
DO $$
DECLARE
  v_resource_id INTEGER;
BEGIN
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Espace Réanimation A';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Réa A1', 'bed', 2, 'available', v_resource_id, 1, 20, 20, 50, 35, 'Monitor, Ventilateur, Dialyse'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa A1');
  
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Réa A2', 'bed', 2, 'available', v_resource_id, 1, 80, 20, 50, 35, 'Monitor, Ventilateur, Dialyse'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa A2');
  
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Réa A3', 'bed', 2, 'available', v_resource_id, 1, 140, 20, 50, 35, 'Monitor, Ventilateur, Dialyse'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa A3');
  
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Réa A4', 'bed', 2, 'available', v_resource_id, 1, 20, 70, 50, 35, 'Monitor, Ventilateur, Dialyse'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa A4');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Espace Réanimation B';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Réa B1', 'bed', 2, 'available', v_resource_id, 1, 20, 20, 50, 35, 'Monitor, Ventilateur, ECMO'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa B1');
  
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Réa B2', 'bed', 2, 'available', v_resource_id, 1, 80, 20, 50, 35, 'Monitor, Ventilateur, ECMO'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa B2');
  
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Réa B3', 'bed', 2, 'available', v_resource_id, 1, 140, 20, 50, 35, 'Monitor, Ventilateur, ECMO'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa B3');
  
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Réa B4', 'bed', 2, 'available', v_resource_id, 1, 20, 70, 50, 35, 'Monitor, Ventilateur, ECMO'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Réa B4');
END $$;

-- ── 3. Add beds under Pédiatrie rooms ─────────────────────────────
DO $$
DECLARE
  v_resource_id INTEGER;
BEGIN
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Pédiatrie 1';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Pédiatrie 1A', 'bed', 3, 'available', v_resource_id, 1, 50, 200, 55, 40, 'Monitor pédiatrique, Chauffe-biberon'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Pédiatrie 1A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Pédiatrie 2';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Pédiatrie 2A', 'bed', 3, 'available', v_resource_id, 1, 50, 200, 55, 40, 'Monitor pédiatrique, Incubateur'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Pédiatrie 2A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Pédiatrie A';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Pédiatrie A1', 'bed', 3, 'available', v_resource_id, 1, 40, 150, 50, 35, 'Monitor, Table à langer'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Pédiatrie A1');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Pédiatrie B';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Pédiatrie B1', 'bed', 3, 'available', v_resource_id, 1, 40, 150, 50, 35, 'Monitor, Table à langer'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Pédiatrie B1');
END $$;

-- ── 4. Add beds under Médecine rooms ────────────────────────────────
DO $$
DECLARE
  v_resource_id INTEGER;
BEGIN
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 1';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Médecine 1A', 'bed', 4, 'available', v_resource_id, 1, 50, 200, 55, 40, 'Monitor, Tensiomètre'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Médecine 1A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 2';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Médecine 2A', 'bed', 4, 'available', v_resource_id, 1, 50, 200, 55, 40, 'Monitor, Tensiomètre'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Médecine 2A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 3';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Médecine 3A', 'bed', 4, 'available', v_resource_id, 1, 50, 200, 55, 40, 'Monitor, Tensiomètre'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Médecine 3A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Médecine A';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Médecine A1', 'bed', 4, 'available', v_resource_id, 1, 40, 150, 50, 35, 'Monitor, Tensiomètre'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Médecine A1');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Médecine B';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Médecine B1', 'bed', 4, 'available', v_resource_id, 1, 40, 150, 50, 35, 'Monitor, Tensiomètre'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Médecine B1');
END $$;

-- ── 5. Add beds under Chirurgie rooms ──────────────────────────────
DO $$
DECLARE
  v_resource_id INTEGER;
BEGIN
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Chirurgie 1';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Chirurgie 1A', 'bed', 5, 'available', v_resource_id, 1, 50, 200, 55, 40, 'Monitor, Table opératoire'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Chirurgie 1A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Chirurgie 2';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Chirurgie 2A', 'bed', 5, 'available', v_resource_id, 1, 50, 200, 55, 40, 'Monitor, Table opératoire'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Chirurgie 2A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Suture';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Suture 1A', 'bed', 5, 'available', v_resource_id, 1, 40, 150, 50, 35, 'Monitor, Matériel suture'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Suture 1A');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Trauma A';
  INSERT INTO resources (name, type, zone_id, status, parent_resource_id, capacity, position_x, position_y, width, height, equipment)
  SELECT 'Lit Trauma A1', 'bed', 5, 'available', v_resource_id, 1, 40, 150, 50, 35, 'Monitor, Radiographie portable'
  WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Lit Trauma A1');
END $$;

-- ── 6. Update existing resource assignments to use beds instead of rooms ──
-- This ensures patients are assigned to beds, not directly to rooms
DO $$
DECLARE
  v_room_id INTEGER;
  v_bed_id INTEGER;
  v_visit_id INTEGER;
  v_assigned_by INTEGER := 1;
BEGIN
  -- For each occupied room, find the first available bed and reassign the patient
  FOR v_room_id, v_visit_id IN 
    SELECT ra.resource_id, ra.visit_id 
    FROM resource_assignments ra 
    JOIN resources r ON ra.resource_id = r.id 
    WHERE r.type IN ('room', 'dechoc', 'emergency_space')
    AND ra.end_time IS NULL
  LOOP
    -- Get first available bed under this room
    SELECT id INTO v_bed_id 
    FROM resources 
    WHERE parent_resource_id = v_room_id 
    AND type = 'bed'
    AND status = 'available'
    LIMIT 1;
    
    IF v_bed_id IS NOT NULL THEN
      -- Update the assignment to use the bed
      UPDATE resource_assignments 
      SET resource_id = v_bed_id 
      WHERE visit_id = v_visit_id 
      AND end_time IS NULL;
      
      -- Mark the bed as occupied
      UPDATE resources SET status = 'occupied' WHERE id = v_bed_id;
      
      -- Mark the room as available (since patient is now in bed)
      UPDATE resources SET status = 'available' WHERE id = v_room_id;
    END IF;
  END LOOP;
END $$;

COMMIT;
