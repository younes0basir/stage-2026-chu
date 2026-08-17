/**
 * Benchmark faithfulness of fast triage lookup against the CSV dataset.
 * Usage: node benchmark-triage.js [--threshold=80]
 */
const {
  loadDataset,
  getFastTriageRecommendation,
  getExpectedFromRecord,
} = require("./services/fastTriageLookup");

const thresholdArg = process.argv.find((a) => a.startsWith("--threshold="));
const priorityThresholdArg = process.argv.find((a) =>
  a.startsWith("--threshold-priority="),
);
const ZONE_THRESHOLD = thresholdArg
  ? parseFloat(thresholdArg.split("=")[1])
  : 80;
const PRIORITY_THRESHOLD = priorityThresholdArg
  ? parseFloat(priorityThresholdArg.split("=")[1])
  : 70;

function runBenchmark() {
  const dataset = loadDataset();
  let zoneCorrect = 0;
  let priorityCorrect = 0;
  let matched = 0;
  const errors = [];

  for (const record of dataset) {
    const expected = getExpectedFromRecord(record);
    const result = getFastTriageRecommendation(
      [{ name: record.Motif_Patient, severity: 5, description: "" }],
      "",
    );

    if (!result) {
      errors.push({
        motif: record.Motif_Patient,
        type: "no_match",
        expected_zone: expected.zone_name,
        expected_priority: expected.priority,
      });
      continue;
    }

    matched++;
    const zoneOk = result.zone_id === expected.zone_id;
    const priorityOk = result.priority === expected.priority;

    if (zoneOk) zoneCorrect++;
    if (priorityOk) priorityCorrect++;

    if (!zoneOk || !priorityOk) {
      errors.push({
        motif: record.Motif_Patient,
        type: "mismatch",
        expected_zone: expected.zone_name,
        got_zone: result.zone_name,
        expected_priority: expected.priority,
        got_priority: result.priority,
        similarity: result.similarity_score,
      });
    }
  }

  const total = dataset.length;
  const zoneAccuracy = total > 0 ? (zoneCorrect / total) * 100 : 0;
  const priorityAccuracy = total > 0 ? (priorityCorrect / total) * 100 : 0;
  const matchRate = total > 0 ? (matched / total) * 100 : 0;

  console.log("=== Benchmark Triage Faithfulness ===\n");
  console.log(`Dataset size:        ${total}`);
  console.log(`Match rate:          ${matchRate.toFixed(1)}% (${matched}/${total})`);
  console.log(`Zone accuracy:       ${zoneAccuracy.toFixed(1)}% (${zoneCorrect}/${total})`);
  console.log(`Priority accuracy:   ${priorityAccuracy.toFixed(1)}% (${priorityCorrect}/${total})`);
  console.log(`Zone threshold:      ${ZONE_THRESHOLD}%`);
  console.log(`Priority threshold:  ${PRIORITY_THRESHOLD}%\n`);

  if (errors.length > 0) {
    console.log(`Errors (${errors.length}):`);
    errors.slice(0, 20).forEach((e, i) => {
      if (e.type === "no_match") {
        console.log(
          `  ${i + 1}. [NO MATCH] ${e.motif} → attendu ${e.expected_zone}/${e.expected_priority}`,
        );
      } else {
        console.log(
          `  ${i + 1}. ${e.motif} → zone ${e.got_zone}/${e.expected_zone}, prio ${e.got_priority}/${e.expected_priority}`,
        );
      }
    });
    if (errors.length > 20) {
      console.log(`  ... and ${errors.length - 20} more`);
    }
  }

  const passed =
    zoneAccuracy >= ZONE_THRESHOLD && priorityAccuracy >= PRIORITY_THRESHOLD;
  console.log(`\nResult: ${passed ? "PASS" : "FAIL"}`);
  process.exit(passed ? 0 : 1);
}

runBenchmark();
