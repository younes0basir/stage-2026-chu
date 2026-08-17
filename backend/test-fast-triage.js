/**
 * Test script for fast triage lookup service
 */
const { getFastTriageRecommendation, getDatasetStats } = require('./services/fastTriageLookup');

console.log('=== Fast Triage Lookup Test ===\n');

// Test 1: Load dataset and show stats
console.log('Test 1: Dataset Statistics');
const stats = getDatasetStats();
console.log(JSON.stringify(stats, null, 2));
console.log('\n');

// Test 2: Test with symptoms that should match exactly
console.log('Test 2: Exact match from dataset');
const exactMatch = getFastTriageRecommendation(
  [{ name: 'Choc anaphylactique suspecté', severity: 9, description: 'Réaction allergique sévère' }],
  'patient en détresse'
);
console.log(JSON.stringify(exactMatch, null, 2));
console.log('\n');

// Test 3: Test with similar symptoms
console.log('Test 3: Similar symptoms (fuzzy match)');
const fuzzyMatch = getFastTriageRecommendation(
  [{ name: 'Douleur thoracique', severity: 8, description: 'Pression dans la poitrine' }],
  ''
);
console.log(JSON.stringify(fuzzyMatch, null, 2));
console.log('\n');

// Test 4: Test with symptoms that should NOT match (returns null)
console.log('Test 4: No match (should return null)');
const noMatch = getFastTriageRecommendation(
  [{ name: 'Symptôme très rare et inconnu', severity: 5, description: 'Description unique' }],
  ''
);
console.log(JSON.stringify(noMatch, null, 2));
console.log('\n');

// Test 5: Test with trauma symptoms
console.log('Test 5: Trauma case');
const traumaMatch = getFastTriageRecommendation(
  [{ name: 'Fracture ouverte de la jambe', severity: 8, description: 'Accident de voiture' }],
  ''
);
console.log(JSON.stringify(traumaMatch, null, 2));
console.log('\n');

console.log('=== Test Complete ===');
