/**
 * Migration: Fix duplicate queue positions
 * This script fixes any existing duplicate queue_position values within the same zone
 */

const pool = require('../config/database');

async function fixQueuePositions() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    console.log('Checking for duplicate queue positions...');
    
    // Check for duplicates
    const duplicates = await client.query(`
      SELECT zone_id, COUNT(*) as count, 
             COUNT(DISTINCT queue_position) as distinct_positions
      FROM queue 
      WHERE called_at IS NULL
      GROUP BY zone_id
      HAVING COUNT(*) != COUNT(DISTINCT queue_position)
    `);
    
    if (duplicates.rows.length === 0) {
      console.log('✅ No duplicate queue positions found.');
      await client.query('ROLLBACK');
      return;
    }
    
    console.log(`Found ${duplicates.rows.length} zones with duplicate positions`);
    console.log('Fixing queue positions...');
    
    // Create a temporary table to store the corrected queue positions
    await client.query(`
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
      ORDER BY zone_id, id
    `);
    
    // Update the queue table with the corrected positions
    await client.query(`
      UPDATE queue q
      SET queue_position = t.new_position
      FROM temp_queue_fix t
      WHERE q.id = t.id
    `);
    
    // Drop the temporary table
    await client.query('DROP TABLE temp_queue_fix');
    
    await client.query('COMMIT');
    
    console.log('✅ Queue positions fixed successfully!');
    
    // Verify the fix
    const remainingDuplicates = await client.query(`
      SELECT zone_id, COUNT(*) as count, 
             COUNT(DISTINCT queue_position) as distinct_positions
      FROM queue 
      WHERE called_at IS NULL
      GROUP BY zone_id
      HAVING COUNT(*) != COUNT(DISTINCT queue_position)
    `);
    
    if (remainingDuplicates.rows.length === 0) {
      console.log('✅ Verification passed: No duplicates remaining.');
    } else {
      console.log('⚠️  Warning: Some duplicates still exist:', remainingDuplicates.rows);
    }
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error fixing queue positions:', error);
    throw error;
  } finally {
    client.release();
  }
}

// Run the migration
fixQueuePositions()
  .then(() => {
    console.log('Migration completed.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });