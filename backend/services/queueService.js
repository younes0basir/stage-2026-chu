/**
 * Shared queue helpers for triage and visit reassignment.
 */

function priorityToEstimatedMinutes(priority) {
  const priorityNum = parseInt(String(priority || "P3").replace("P", ""), 10);
  return [0, 0, 15, 60, 120, 240][priorityNum] || 60;
}

/**
 * Insert or update queue entry for a visit in the target zone.
 * Resets called_at so the patient re-enters the waiting queue.
 */
async function requeueVisit(client, visitId, zoneId, priority) {
  const estimatedMinutes = priorityToEstimatedMinutes(priority);

  const queueExisting = await client.query(
    `SELECT id FROM queue WHERE visit_id = $1 LIMIT 1`,
    [visitId],
  );

  if (queueExisting.rows.length > 0) {
    await client.query(
      `UPDATE queue
       SET priority = $1,
           estimated_minutes = $2,
           zone_id = $3,
           called_at = NULL
       WHERE visit_id = $4`,
      [priority, estimatedMinutes, zoneId, visitId],
    );
    return;
  }

  const queueMax = await client.query(
    `SELECT COALESCE(MAX(queue_position), 0) AS max_position
     FROM queue
     WHERE zone_id = $1 AND called_at IS NULL`,
    [zoneId],
  );
  const position = parseInt(queueMax.rows[0].max_position, 10) + 1;

  await client.query(
    `INSERT INTO queue (visit_id, priority, queue_position, estimated_minutes, zone_id)
     VALUES ($1, $2, $3, $4, $5)`,
    [visitId, priority, position, estimatedMinutes, zoneId],
  );
}

module.exports = {
  priorityToEstimatedMinutes,
  requeueVisit,
};
