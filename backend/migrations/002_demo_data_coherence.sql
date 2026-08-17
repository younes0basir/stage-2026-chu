-- 002_demo_data_coherence.sql
-- Objectif:
-- 1) Réduire les ressources fictives en doublon
-- 2) Synchroniser occupation ressources <-> visites actives
-- 3) Éviter l'affichage contradictoire dans les dashboards

BEGIN;

-- ============================================================
-- A) Réduire les données fictives (garder 1 ressource par type/zone)
--    Supprime seulement les doublons SANS assignment actif.
-- ============================================================
WITH ranked AS (
  SELECT
    r.id,
    r.zone_id,
    lower(coalesce(r.type, 'unknown')) AS type_norm,
    row_number() OVER (
      PARTITION BY r.zone_id, lower(coalesce(r.type, 'unknown'))
      ORDER BY r.name, r.id
    ) AS rn
  FROM resources r
),
to_delete AS (
  SELECT rk.id
  FROM ranked rk
  WHERE rk.rn > 1
    AND NOT EXISTS (
      SELECT 1
      FROM resource_assignments ra
      WHERE ra.resource_id = rk.id
        AND ra.end_time IS NULL
    )
)
DELETE FROM resources r
USING to_delete d
WHERE r.id = d.id;

-- ============================================================
-- B) Auto-assign minimal pour cohérence demo
--    Pour chaque visite active sans ressource active, assigner
--    une ressource disponible dans la même zone.
-- ============================================================
WITH active_visits AS (
  SELECT
    ev.id AS visit_id,
    ev.zone_id,
    row_number() OVER (
      PARTITION BY ev.zone_id
      ORDER BY ev.arrival_time, ev.id
    ) AS rn
  FROM emergency_visits ev
  JOIN patients p ON p.id = ev.patient_id
  WHERE ev.zone_id IS NOT NULL
    AND ev.departure_time IS NULL
    AND coalesce(ev.status, 'registered') <> 'discharged'
    AND coalesce(p.is_deleted, false) = false
    AND coalesce(p.is_active, true) = true
    AND NOT EXISTS (
      SELECT 1
      FROM resource_assignments ra
      WHERE ra.visit_id = ev.id
        AND ra.end_time IS NULL
    )
),
free_resources AS (
  SELECT
    r.id AS resource_id,
    r.zone_id,
    row_number() OVER (
      PARTITION BY r.zone_id
      ORDER BY
        CASE
          WHEN lower(coalesce(r.type, '')) IN ('emergency_space', 'dechoc', 'déchocage', 'dechocage') THEN 1
          WHEN lower(coalesce(r.type, '')) IN ('room', 'salle', 'box') THEN 2
          WHEN lower(coalesce(r.type, '')) IN ('bed', 'lit') THEN 3
          ELSE 4
        END,
        r.name,
        r.id
    ) AS rn
  FROM resources r
  WHERE coalesce(r.status, 'available') = 'available'
    AND NOT EXISTS (
      SELECT 1
      FROM resource_assignments ra
      WHERE ra.resource_id = r.id
        AND ra.end_time IS NULL
    )
),
new_pairs AS (
  SELECT av.visit_id, fr.resource_id
  FROM active_visits av
  JOIN free_resources fr
    ON fr.zone_id = av.zone_id
   AND fr.rn = av.rn
)
INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
SELECT np.visit_id, np.resource_id, NULL, now()
FROM new_pairs np;

-- ============================================================
-- C) Recalculer statut ressources à partir des assignments actifs
-- ============================================================
UPDATE resources r
SET status = 'occupied'
WHERE EXISTS (
  SELECT 1
  FROM resource_assignments ra
  WHERE ra.resource_id = r.id
    AND ra.end_time IS NULL
)
  AND coalesce(r.status, '') <> 'maintenance';

UPDATE resources r
SET status = 'available'
WHERE NOT EXISTS (
  SELECT 1
  FROM resource_assignments ra
  WHERE ra.resource_id = r.id
    AND ra.end_time IS NULL
)
  AND coalesce(r.status, '') <> 'maintenance';

COMMIT;
