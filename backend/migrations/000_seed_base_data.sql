-- ============================================================
-- Migration 000: Seed base zones and resources
-- This must run before other migrations that reference specific resource IDs
-- ============================================================

BEGIN;

-- ── 1. Seed Zones ───────────────────────────────────────────
INSERT INTO zones (name, capacity, description)
SELECT 'Triage', 50, 'Zone de triage initial'
WHERE NOT EXISTS (SELECT 1 FROM zones WHERE name = 'Triage');

INSERT INTO zones (name, capacity, description)
SELECT 'Déchocage', 10, 'Zone de choc et traumatologie'
WHERE NOT EXISTS (SELECT 1 FROM zones WHERE name = 'Déchocage');

INSERT INTO zones (name, capacity, description)
SELECT 'Pédiatrie', 15, 'Zone pédiatrique'
WHERE NOT EXISTS (SELECT 1 FROM zones WHERE name = 'Pédiatrie');

INSERT INTO zones (name, capacity, description)
SELECT 'Médecine', 20, 'Zone médecine générale'
WHERE NOT EXISTS (SELECT 1 FROM zones WHERE name = 'Médecine');

INSERT INTO zones (name, capacity, description)
SELECT 'Chirurgie', 15, 'Zone chirurgie'
WHERE NOT EXISTS (SELECT 1 FROM zones WHERE name = 'Chirurgie');

INSERT INTO zones (name, capacity, description)
SELECT 'Observation', 25, 'Zone d''observation'
WHERE NOT EXISTS (SELECT 1 FROM zones WHERE name = 'Observation');

-- ── 2. Seed Resources ────────────────────────────────────────
-- Déchocage (zone_id=2)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment)
SELECT 'Salle Déchoc 1', 'dechoc', 2, 'available', 1, 40, 170, 160, 110, 'Monitor, Ventilator, Defibrillator, Suction'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Salle Déchoc 1');

INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment)
SELECT 'Espace Réanimation A', 'emergency_space', 2, 'available', 3, 40, 430, 170, 110, 'Monitor, Ventilator, Dialysis, Infusion pump'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Espace Réanimation A');

-- Pédiatrie (zone_id=3)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment)
SELECT 'Salle Pédiatrie 1', 'room', 3, 'available', 1, 420, 300, 170, 110, 'Monitor, Pediatric instruments, Toys'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Salle Pédiatrie 1');

-- Médecine (zone_id=4)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment)
SELECT 'Salle Médecine 1', 'room', 4, 'available', 1, 40, 300, 170, 110, 'Monitor, ECG, Ultrasound'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Salle Médecine 1');

-- Chirurgie (zone_id=5)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment)
SELECT 'Salle Chirurgie 1', 'room', 5, 'available', 1, 230, 300, 170, 110, 'Monitor, Surgical lights, Defibrillator'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Salle Chirurgie 1');

-- Observation (zone_id=6)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment)
SELECT 'Salle Observation 1', 'room', 6, 'available', 1, 40, 560, 200, 110, 'Monitor, Oxygen, Call button'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Salle Observation 1');

-- Triage (zone_id=1)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment)
SELECT 'Triage', 'emergency_space', 1, 'available', 1, 40, 30, 180, 100, 'Monitor, Defibrillator, ECG'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Triage');

INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment)
SELECT 'Waiting Area', 'emergency_space', 1, 'available', 20, 260, 30, 200, 100, 'Chairs, TV, Water dispenser'
WHERE NOT EXISTS (SELECT 1 FROM resources WHERE name = 'Waiting Area');

-- ── 3. Seed Symptoms ─────────────────────────────────────────
INSERT INTO symptoms (name, category)
SELECT 'Douleur thoracique', 'Cardiologique'
WHERE NOT EXISTS (SELECT 1 FROM symptoms WHERE name = 'Douleur thoracique');

INSERT INTO symptoms (name, category)
SELECT 'Difficulté respiratoire', 'Respiratoire'
WHERE NOT EXISTS (SELECT 1 FROM symptoms WHERE name = 'Difficulté respiratoire');

INSERT INTO symptoms (name, category)
SELECT 'Douleur abdominale', 'Digestif'
WHERE NOT EXISTS (SELECT 1 FROM symptoms WHERE name = 'Douleur abdominale');

INSERT INTO symptoms (name, category)
SELECT 'Céphalées', 'Neurologique'
WHERE NOT EXISTS (SELECT 1 FROM symptoms WHERE name = 'Céphalées');

INSERT INTO symptoms (name, category)
SELECT 'Fièvre', 'Général'
WHERE NOT EXISTS (SELECT 1 FROM symptoms WHERE name = 'Fièvre');

INSERT INTO symptoms (name, category)
SELECT 'Nausées/Vomissements', 'Digestif'
WHERE NOT EXISTS (SELECT 1 FROM symptoms WHERE name = 'Nausées/Vomissements');

INSERT INTO symptoms (name, category)
SELECT 'Traumatisme', 'Traumatologique'
WHERE NOT EXISTS (SELECT 1 FROM symptoms WHERE name = 'Traumatisme');

INSERT INTO symptoms (name, category)
SELECT 'Perte de conscience', 'Neurologique'
WHERE NOT EXISTS (SELECT 1 FROM symptoms WHERE name = 'Perte de conscience');

COMMIT;
