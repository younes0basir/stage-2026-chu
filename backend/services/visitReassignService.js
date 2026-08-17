const { requeueVisit } = require("./queueService");

/**
 * Resolve current triage priority for a visit (nurse override > AI > P3 default).
 */
async function resolveVisitPriority(client, visitId) {
  const result = await client.query(
    `SELECT COALESCE(
       (SELECT priority FROM nurse_triage WHERE visit_id = $1 ORDER BY created_at DESC LIMIT 1),
       (SELECT priority FROM ai_triage WHERE visit_id = $1 ORDER BY created_at DESC LIMIT 1),
       'P3'
     ) AS priority`,
    [visitId],
  );
  return result.rows[0]?.priority || "P3";
}

/**
 * Reassign a visit to another zone (internal specialty transfer).
 * Closes active consultation, releases resources, re-queues patient.
 */
async function reassignVisitToZone(client, { visitId, targetZoneId, reason, userId }) {
  const visitResult = await client.query(
    `SELECT id, zone_id, status
     FROM emergency_visits
     WHERE id = $1`,
    [visitId],
  );
  if (visitResult.rows.length === 0) {
    const error = new Error("Visit not found.");
    error.code = "NOT_FOUND";
    throw error;
  }

  const visit = visitResult.rows[0];
  const fromZoneId = visit.zone_id;

  if (fromZoneId === targetZoneId) {
    const error = new Error("Patient is already assigned to this zone.");
    error.code = "VALIDATION_ERROR";
    throw error;
  }

  const priority = await resolveVisitPriority(client, visitId);

  // Close active consultation(s)
  await client.query(
    `UPDATE consultations
     SET ended_at = NOW(),
         outcome = 'transferred',
         notes = COALESCE(notes, '') || CASE WHEN notes IS NULL OR notes = '' THEN $2 ELSE E'\n' || $2 END
     WHERE visit_id = $1 AND ended_at IS NULL`,
    [visitId, reason ? `Réaffectation: ${reason}` : "Réaffectation vers autre spécialité"],
  );

  // Release active resource assignments
  const assignRows = await client.query(
    `UPDATE resource_assignments
     SET end_time = NOW(),
         released_by = $2
     WHERE visit_id = $1 AND end_time IS NULL
     RETURNING resource_id`,
    [visitId, userId],
  );
  const releasedIds = assignRows.rows.map((r) => r.resource_id);
  if (releasedIds.length > 0) {
    await client.query(
      `UPDATE resources SET status = 'available' WHERE id = ANY($1::int[])`,
      [releasedIds],
    );
  }

  // Update visit — keep patient in active circuit
  const updatedVisit = await client.query(
    `UPDATE emergency_visits
     SET zone_id = $1,
         status = 'triaged',
         transferred_to_zone_id = $1,
         transferred_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [targetZoneId, visitId],
  );

  await requeueVisit(client, visitId, targetZoneId, priority);

  await client.query(
    `INSERT INTO patient_event_logs (visit_id, user_id, event_type, metadata)
     VALUES ($1, $2, 'transfer', $3)`,
    [
      visitId,
      userId,
      JSON.stringify({
        from_zone_id: fromZoneId,
        target_zone_id: targetZoneId,
        reason,
        source: "doctor_reassign",
        priority,
      }),
    ],
  );

  return {
    visit: updatedVisit.rows[0],
    releasedResourceIds: releasedIds,
    priority,
    fromZoneId,
  };
}

module.exports = {
  reassignVisitToZone,
  resolveVisitPriority,
};
