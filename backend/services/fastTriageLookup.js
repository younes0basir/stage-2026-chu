/**
 * Fast Triage Lookup Service
 * Uses pre-classified dataset for instant triage decisions without API calls
 */
const fs = require('fs');
const path = require('path');

// In-memory cache of the dataset
let triageCache = null;
let symptomIndex = null;

// Priority mapping from dataset to system
const URGENCY_PRIORITY_MAP = {
  'Critiques': 'P1',
  '⚡ Urgents': 'P2',
  '✅ Routiniers': 'P4'
};

// Wait time mapping to priority (fallback)
const WAIT_TIME_PRIORITY_MAP = {
  'Immédiat': 'P1',
  '< 15 min': 'P2',
  '< 30 min': 'P2',
  '< 60 min': 'P3',
  '< 90 min': 'P3',
  '< 120 min': 'P4'
};

// Zone mapping based on medical category
const CATEGORY_ZONE_MAP = {
  'Cardiovasculaire': { id: 2, name: 'Déchocage' },
  'Neurologique': { id: 2, name: 'Déchocage' },
  'Respiratoire': { id: 2, name: 'Déchocage' },
  'Immunologique': { id: 2, name: 'Déchocage' },
  'Traumatisme': { id: 5, name: 'Chirurgie' },
  'Digestif': { id: 4, name: 'Médecine' },
  'Infectieux': { id: 4, name: 'Médecine' },
  'Dermatologique': { id: 1, name: 'Pré urgence' },
  'Musculosquelettique': { id: 5, name: 'Chirurgie' },
  'Psychiatrique / Toxicologie': { id: 6, name: 'Observation' },
  'Administratif': { id: 1, name: 'Pré urgence' }
};

/**
 * Load and parse the CSV dataset
 */
function loadDataset() {
  if (triageCache) return triageCache;

  try {
    const csvPath = path.join(__dirname, '../urgences_dataset_expanded.csv');
    const csvContent = fs.readFileSync(csvPath, 'utf-8');
    
    const lines = csvContent.split('\n').filter(line => line.trim());
    const headers = lines[0].split(',').map(h => h.trim());
    
    triageCache = lines.slice(1).map(line => {
      const values = line.split(',').map(v => v.trim());
      const record = {};
      headers.forEach((header, index) => {
        record[header] = values[index] || '';
      });
      return record;
    }).filter(record => record.Code_ID); // Filter empty rows

    // Build symptom index for fast fuzzy matching
    symptomIndex = new Map();
    triageCache.forEach(record => {
      const keywords = extractKeywords(record.Motif_Patient);
      keywords.forEach(keyword => {
        if (!symptomIndex.has(keyword)) {
          symptomIndex.set(keyword, []);
        }
        symptomIndex.get(keyword).push(record);
      });
    });

    console.log(`[FastTriage] Loaded ${triageCache.length} records, indexed ${symptomIndex.size} keywords`);
    return triageCache;
  } catch (error) {
    console.error('[FastTriage] Failed to load dataset:', error.message);
    return [];
  }
}

/**
 * Extract keywords from French text for indexing
 */
function extractKeywords(text) {
  if (!text) return [];
  
  const stopWords = ['et', 'de', 'la', 'le', 'les', 'du', 'des', 'à', 'avec', 'pour', 'par', 'sur', 'en', 'au', 'aux', 'un', 'une', 'se', 'sexe'];
  
  // Keep important medical terms even if short
  const importantTerms = ['avc', 'vhi', 'sida', 'ict', 'ecg', 'ir', 'ur', 'orl'];
  
  return text
    .toLowerCase()
    .replace(/[^\w\sàâäéèêëïîôùûüç]/g, ' ')
    .split(/\s+/)
    .filter(word => {
      const cleanWord = word.trim();
      return cleanWord.length > 2 || importantTerms.includes(cleanWord);
    })
    .filter(word => !stopWords.includes(word));
}

/**
 * Calculate similarity between two symptom descriptions
 */
function calculateSimilarity(text1, text2) {
  const keywords1 = extractKeywords(text1);
  const keywords2 = extractKeywords(text2);
  
  if (keywords1.length === 0 || keywords2.length === 0) return 0;
  
  const intersection = keywords1.filter(k => keywords2.includes(k));
  const union = [...new Set([...keywords1, ...keywords2])];
  
  return intersection.length / union.length;
}

/**
 * Find best matching records in the dataset
 */
function findMatches(symptoms, additionalInfo = '', threshold = 0.3) {
  const dataset = loadDataset();
  if (dataset.length === 0) return [];

  // Combine all symptom text
  const symptomText = symptoms
    .map(s => `${s.name} ${s.description || ''}`.toLowerCase())
    .join(' ') + ' ' + (additionalInfo || '').toLowerCase();

  const matches = dataset.map(record => {
    // Check for exact or near-exact match first
    const recordText = record.Motif_Patient.toLowerCase();
    let similarity = calculateSimilarity(symptomText, recordText);
    
    // Boost similarity if symptom name is contained in record
    const symptomNames = symptoms.map(s => s.name.toLowerCase()).join(' ');
    if (recordText.includes(symptomNames) || symptomNames.includes(recordText)) {
      similarity = Math.min(1.0, similarity + 0.4);
    }
    
    return {
      record,
      similarity
    };
  });

  // Sort by similarity and filter above threshold
  return matches
    .filter(m => m.similarity >= threshold)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5); // Return top 5 matches
}

/**
 * Convert dataset record to triage recommendation format
 */
function recordToRecommendation(record, similarity) {
  const urgency = record.Niveau_Urgence;
  const category = record.Catégorie_Médicale;
  
  // Determine priority from urgency level
  let priority = URGENCY_PRIORITY_MAP[urgency];
  if (!priority) {
    priority = WAIT_TIME_PRIORITY_MAP[record.Temps_Attente_Max_Cible] || 'P3';
  }
  
  // Determine zone from category
  const zone = CATEGORY_ZONE_MAP[category] || { id: 4, name: 'Médecine' };
  
  // Calculate confidence based on similarity
  const confidence = Math.min(0.95, 0.6 + (similarity * 0.35));
  
  return {
    priority,
    zone_id: zone.id,
    zone_name: zone.name,
    confidence,
    justification: `Fast lookup match (${Math.round(similarity * 100)}% similarity): ${record.Motif_Patient} (${category}, ${urgency})`,
    recommendations: [
      `Based on similar case: ${record.Motif_Patient}`,
      `Target wait time: ${record.Temps_Attente_Max_Cible}`,
      `Category: ${category}`,
      'Clinical validation by nurse required'
    ],
    model_version: 'fast-lookup-v1',
    matched_record: record.Code_ID,
    similarity_score: similarity
  };
}

/**
 * Get triage recommendation using fast lookup
 * Returns null if no good match found (threshold < 0.25)
 */
function getFastTriageRecommendation(symptoms, additionalInfo = '') {
  const matches = findMatches(symptoms, additionalInfo, 0.25);
  
  if (matches.length === 0) {
    return null; // No good match, fallback to AI
  }
  
  const bestMatch = matches[0];
  
  // Only use fast lookup if similarity is good enough
  if (bestMatch.similarity < 0.3) {
    return null;
  }
  
  return recordToRecommendation(bestMatch.record, bestMatch.similarity);
}

/**
 * Expected zone/priority for a dataset record (benchmark ground truth).
 */
function getExpectedFromRecord(record) {
  const urgency = record.Niveau_Urgence;
  const category = record.Catégorie_Médicale;
  let priority = URGENCY_PRIORITY_MAP[urgency];
  if (!priority) {
    priority = WAIT_TIME_PRIORITY_MAP[record.Temps_Attente_Max_Cible] || "P3";
  }
  const zone = CATEGORY_ZONE_MAP[category] || { id: 4, name: "Médecine" };
  return { priority, zone_id: zone.id, zone_name: zone.name };
}

/**
 * Get statistics about the loaded dataset
 */
function getDatasetStats() {
  const dataset = loadDataset();
  
  const categoryCounts = {};
  const urgencyCounts = {};
  
  dataset.forEach(record => {
    categoryCounts[record.Catégorie_Médicale] = (categoryCounts[record.Catégorie_Médicale] || 0) + 1;
    urgencyCounts[record.Niveau_Urgence] = (urgencyCounts[record.Niveau_Urgence] || 0) + 1;
  });
  
  return {
    totalRecords: dataset.length,
    indexedKeywords: symptomIndex?.size || 0,
    categories: categoryCounts,
    urgencyLevels: urgencyCounts
  };
}

module.exports = {
  getFastTriageRecommendation,
  getDatasetStats,
  loadDataset,
  findMatches,
  getExpectedFromRecord,
};
