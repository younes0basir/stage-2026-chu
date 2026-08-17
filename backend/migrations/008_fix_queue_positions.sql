-- Migration: Fix duplicate queue positions
-- This script fixes any existing duplicate queue_position values within the same zone

-- Begin transaction
BEGIN;

-- Create a temporary table to store the corrected queue positions
CREATE TEMPORARY TABLE temp_queue_fix AS
SELECT 
    id,
    visit_id,
    priority,
    zone_id,
    estimated_minutes,
    called_at,
    ROW_NUMBER() OVER (PARTITION BY zone_id ORDER BY id) as new_position
FROM queue
WHERE called_at IS NULL
ORDER BY zone_id, id;

-- Update the queue table with the corrected positions
UPDATE queue q
SET queue_position = t.new_position
FROM temp_queue_fix t
WHERE q.id = t.id;

-- Drop the temporary table
DROP TABLE temp_queue_fix;

-- Commit the transaction
COMMIT;

-- Verify the fix
SELECT zone_id, COUNT(*) as count, 
       COUNT(DISTINCT queue_position) as distinct_positions
FROM queue 
WHERE called_at IS NULL
GROUP BY zone_id
HAVING COUNT(*) != COUNT(DISTINCT queue_position);