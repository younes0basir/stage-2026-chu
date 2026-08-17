/**
 * Test script to create a queue scenario for testing called patients
 * Creates a patient, adds them to queue, and calls them without assigning to bed
 */

const pool = require('./config/database');

async function createTestQueueScenario() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    console.log('Creating test queue scenario...');
    
    // Create a test patient
    const patientResult = await client.query(
      `INSERT INTO patients (national_id, first_name, last_name, birth_date, gender, phone, address)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id`,
      ['TEST123', 'Test', 'Patient', '1990-01-01', 'M', '0600000000', 'Test Address']
    );
    const patientId = patientResult.rows[0].id;
    console.log(`Created patient with ID: ${patientId}`);
    
    // Create a test visit
    const visitResult = await client.query(
      `INSERT INTO emergency_visits (patient_id, arrival_mode, chief_complaint, status, registered_by, arrival_time)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING id, unique_code`,
      [patientId, 'Self', 'Test complaint', 'triaged', 1]
    );
    const visitId = visitResult.rows[0].id;
    const uniqueCode = visitResult.rows[0].unique_code;
    console.log(`Created visit with ID: ${visitId}, Code: ${uniqueCode}`);
    
    // Get next available queue position for zone 4
    const positionResult = await client.query(
      `SELECT COALESCE(MAX(queue_position), 0) + 1 as next_position FROM queue WHERE zone_id = 4`
    );
    const nextPosition = positionResult.rows[0].next_position;
    
    // Add to queue
    const queueResult = await client.query(
      `INSERT INTO queue (visit_id, priority, queue_position, estimated_minutes, zone_id, called_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       RETURNING id`,
      [visitId, 'P3', nextPosition, 30, 4]
    );
    const queueId = queueResult.rows[0].id;
    console.log(`Added to queue with ID: ${queueId} and called_at set to NOW()`);
    
    await client.query('COMMIT');
    
    console.log('✅ Test queue scenario created successfully!');
    console.log(`Patient ID: ${patientId}`);
    console.log(`Visit ID: ${visitId}`);
    console.log(`Unique Code: ${uniqueCode}`);
    console.log(`Queue ID: ${queueId}`);
    console.log('');
    console.log('This patient is now "called" but not assigned to a bed.');
    console.log('You can test the /api/queue/called-patients endpoint to see this patient.');
    console.log('You can test the /api/queue/assign-to-bed endpoint to assign them to a bed.');
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ Error creating test scenario:', error);
    throw error;
  } finally {
    client.release();
  }
}

createTestQueueScenario()
  .then(() => {
    console.log('Test completed.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Test failed:', error);
    process.exit(1);
  });