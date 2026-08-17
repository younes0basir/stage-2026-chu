/**
 * End-to-end circuit test for doctor reassignment (zone transfer).
 * Usage: node test-circuit-complet.js
 *
 * Creates an isolated scenario in a transaction, runs reassignVisitToZone,
 * asserts post-conditions, then ROLLBACK (no persistent test data).
 */
require("dotenv").config();
const pool = require("./config/database");
const { reassignVisitToZone } = require("./services/visitReassignService");

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERT FAILED: ${message}`);
  }
}

async function getZoneId(client, namePattern) {
  const result = await client.query(
    `SELECT id, name FROM zones WHERE name ILIKE $1 LIMIT 1`,
    [`%${namePattern}%`],
  );
  if (result.rows.length === 0) {
    throw new Error(`Zone not found matching: ${namePattern}`);
  }
  return result.rows[0].id;
}

async function getTestUserId(client) {
  const result = await client.query(
    `SELECT u.id FROM users u
     JOIN user_roles ur ON ur.user_id = u.id
     JOIN roles r ON r.id = ur.role_id
     WHERE r.name ILIKE '%doctor%' OR r.name ILIKE '%medecin%'
     LIMIT 1`,
  );
  if (result.rows.length > 0) return result.rows[0].id;

  const fallback = await client.query(`SELECT id FROM users LIMIT 1`);
  if (fallback.rows.length === 0) {
    throw new Error("No users in database for test");
  }
  return fallback.rows[0].id;
}

async function runCircuitTest() {
  const client = await pool.connect();
  let passed = 0;

  try {
    await client.query("BEGIN");
    console.log("=== Test Circuit Complet — Réaffectation médecin ===\n");

    const medecineZoneId = await getZoneId(client, "decine");
    const chirurgieZoneId = await getZoneId(client, "Chirurgie");
    const doctorId = await getTestUserId(client);

    // 1. Create patient + visit
    const patientResult = await client.query(
      `INSERT INTO patients (national_id, first_name, last_name, birth_date, gender, phone)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [
        `TEST-CIRCUIT-${Date.now()}`,
        "Circuit",
        "Test",
        "1985-06-15",
        "M",
        "0600000001",
      ],
    );
    const patientId = patientResult.rows[0].id;
    console.log(`✓ Patient créé (id=${patientId})`);
    passed++;

    const visitResult = await client.query(
      `INSERT INTO emergency_visits (patient_id, arrival_mode, chief_complaint, status, zone_id, registered_by, arrival_time)
       VALUES ($1, 'Self', $2, 'in_treatment', $3, $4, NOW())
       RETURNING id`,
      [patientId, "Fracture ouverte jambe", medecineZoneId, doctorId],
    );
    const visitId = visitResult.rows[0].id;
    console.log(`✓ Visite créée (id=${visitId}, zone=Médecine)`);
    passed++;

    // 2. AI triage (wrong zone — Médecine)
    await client.query(
      `INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, model_version, justification)
       VALUES ($1, 'P2', $2, 0.75, 'test', 'Test AI triage')`,
      [visitId, medecineZoneId],
    );
    console.log("✓ Triage IA inséré");
    passed++;

    // 3. Nurse validation
    await client.query(
      `INSERT INTO nurse_triage (visit_id, nurse_id, priority, zone_id, notes, ai_accepted)
       VALUES ($1, $2, 'P2', $3, 'Validation test', true)`,
      [visitId, doctorId, medecineZoneId],
    );
    console.log("✓ Triage infirmier inséré");
    passed++;

    // 4. Queue entry
    await client.query(
      `INSERT INTO queue (visit_id, priority, queue_position, estimated_minutes, zone_id, called_at)
       VALUES ($1, 'P2', 1, 15, $2, NOW())`,
      [visitId, medecineZoneId],
    );
    console.log("✓ File d'attente créée");
    passed++;

    // 5. Resource + active consultation
    const resourceResult = await client.query(
      `SELECT id FROM resources WHERE zone_id = $1 AND status = 'available' LIMIT 1`,
      [medecineZoneId],
    );
    let resourceId = resourceResult.rows[0]?.id;
    if (!resourceId) {
      const newRes = await client.query(
        `INSERT INTO resources (name, type, zone_id, status, capacity)
         VALUES ('Test-Bed-Circuit', 'bed', $1, 'available', 1)
         RETURNING id`,
        [medecineZoneId],
      );
      resourceId = newRes.rows[0].id;
    }

    await client.query(
      `UPDATE resources SET status = 'occupied' WHERE id = $1`,
      [resourceId],
    );

    const assignResult = await client.query(
      `INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
       VALUES ($1, $2, $3, NOW())
       RETURNING id`,
      [visitId, resourceId, doctorId],
    );
    const assignmentId = assignResult.rows[0].id;

    const consultResult = await client.query(
      `INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, started_at)
       VALUES ($1, $2, $3, NOW())
       RETURNING id`,
      [visitId, doctorId, assignmentId],
    );
    const consultationId = consultResult.rows[0].id;
    console.log(`✓ Consultation active (id=${consultationId})`);
    passed++;

    // 6. Reassign to Chirurgie
    const reason = "Erreur affectation IA — trauma chirurgical";
    await reassignVisitToZone(client, {
      visitId,
      targetZoneId: chirurgieZoneId,
      reason,
      userId: doctorId,
    });
    console.log("✓ Réaffectation exécutée → Chirurgie");
    passed++;

    // 7. Assertions
    const visitCheck = await client.query(
      `SELECT zone_id, status, transferred_to_zone_id FROM emergency_visits WHERE id = $1`,
      [visitId],
    );
    const visit = visitCheck.rows[0];
    assert(visit.zone_id === chirurgieZoneId, "zone_id should be Chirurgie");
    assert(visit.status === "triaged", "status should be triaged, not transferred");
    assert(
      visit.transferred_to_zone_id === chirurgieZoneId,
      "transferred_to_zone_id should be set",
    );
    console.log("✓ Visite : zone=Chirurgie, status=triaged");
    passed++;

    const queueCheck = await client.query(
      `SELECT zone_id, called_at FROM queue WHERE visit_id = $1`,
      [visitId],
    );
    assert(queueCheck.rows.length === 1, "patient should remain in queue");
    assert(
      queueCheck.rows[0].zone_id === chirurgieZoneId,
      "queue zone should be Chirurgie",
    );
    assert(queueCheck.rows[0].called_at === null, "called_at should be reset");
    console.log("✓ File d'attente : zone Chirurgie, rappel réinitialisé");
    passed++;

    const consultCheck = await client.query(
      `SELECT ended_at, outcome FROM consultations WHERE id = $1`,
      [consultationId],
    );
    assert(consultCheck.rows[0].ended_at !== null, "consultation should be ended");
    assert(
      consultCheck.rows[0].outcome === "transferred",
      "consultation outcome should be transferred",
    );
    console.log("✓ Consultation clôturée avec outcome=transferred");
    passed++;

    const resourceCheck = await client.query(
      `SELECT status FROM resources WHERE id = $1`,
      [resourceId],
    );
    assert(
      resourceCheck.rows[0].status === "available",
      "resource should be available",
    );
    console.log("✓ Ressource libérée");
    passed++;

    const logCheck = await client.query(
      `SELECT event_type, metadata FROM patient_event_logs
       WHERE visit_id = $1 AND event_type = 'transfer'
       ORDER BY created_at DESC LIMIT 1`,
      [visitId],
    );
    assert(logCheck.rows.length === 1, "transfer event should be logged");
    const meta =
      typeof logCheck.rows[0].metadata === "string"
        ? JSON.parse(logCheck.rows[0].metadata)
        : logCheck.rows[0].metadata;
    assert(meta.source === "doctor_reassign", "log source should be doctor_reassign");
    assert(meta.target_zone_id === chirurgieZoneId, "log target_zone_id correct");
    console.log("✓ Événement audit log enregistré");
    passed++;

    await client.query("ROLLBACK");
    console.log("\n=== Résultat : PASS (transaction annulée, aucune donnée persistée) ===");
    console.log(`Checks passed: ${passed}`);
    process.exit(0);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("\n=== Résultat : FAIL ===");
    console.error(error.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

runCircuitTest();
