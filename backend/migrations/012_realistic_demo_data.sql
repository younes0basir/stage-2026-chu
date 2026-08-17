-- ============================================================
-- Migration 012: Create realistic demo data for presentation
-- This migration creates comprehensive, realistic data for demonstrations
-- ============================================================

BEGIN;

-- ── 1. Realistic Symptoms Database ────────────────────────────────
INSERT INTO symptoms (name, category) VALUES
('Douleur thoracique', 'Cardiologique'),
('Essoufflement', 'Respiratoire'),
('Toux persistante', 'Respiratoire'),
('Douleur abdominale', 'Digestif'),
('Nausées', 'Digestif'),
('Vomissements', 'Digestif'),
('Céphalées', 'Neurologique'),
('Vertiges', 'Neurologique'),
('Perte de conscience', 'Neurologique'),
('Confusion mentale', 'Neurologique'),
('Fièvre élevée', 'Général'),
('Frissons', 'Général'),
('Fatigue intense', 'Général'),
('Faiblesse musculaire', 'Général'),
('Traumatisme crânien', 'Traumatologique'),
('Fracture suspectée', 'Traumatologique'),
('Blessure par arme', 'Traumatologique'),
('Brûlures', 'Traumatologique'),
('Hémorragie', 'Traumatologique'),
('Douleur articulaire', 'Orthopédique'),
('Enflure articulation', 'Orthopédique'),
('Difficulté à marcher', 'Orthopédique'),
('Palpitations', 'Cardiologique'),
('Pression artérielle élevée', 'Cardiologique'),
('Douleur lombaire', 'Orthopédique'),
('Éruption cutanée', 'Dermatologique'),
('Démangeaisons', 'Dermatologique'),
('Réaction allergique', 'Dermatologique'),
('Gonflement visage', 'Dermatologique'),
('Difficulté à uriner', 'Urologique'),
('Douleur flank', 'Urologique'),
('Sang dans urine', 'Urologique'),
('Anxiété', 'Psychologique'),
('Crise de panique', 'Psychologique'),
('Dépression', 'Psychologique'),
('Insomnie', 'Psychologique'),
('Convulsions', 'Neurologique'),
('Engourdissement', 'Neurologique'),
('Troubles visuels', 'Neurologique'),
('Troubles de la parole', 'Neurologique'),
('Douleur thoracique irradiante', 'Cardiologique'),
('Oppression thoracique', 'Cardiologique');

-- ── 2. Comprehensive Resources ─────────────────────────────────────
-- Déchocage Zone (zone_id=2)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment) VALUES
('Salle Déchoc 1', 'dechoc', 2, 'available', 1, 40, 170, 160, 110, 'Monitor cardiaque, Ventilateur, Défibrillateur, Aspirateur, Pousse-seringue'),
('Salle Déchoc 2', 'dechoc', 2, 'available', 1, 220, 170, 160, 110, 'Monitor cardiaque, Ventilateur, Défibrillateur, Aspirateur'),
('Espace Réanimation A', 'emergency_space', 2, 'available', 4, 40, 430, 200, 110, 'Monitor multiparamétrique, Ventilateur, Dialyse, Pompe à perfusion'),
('Espace Réanimation B', 'emergency_space', 2, 'available', 4, 260, 430, 200, 110, 'Monitor multiparamétrique, Ventilateur, ECMO, Pompe à perfusion');

-- Pédiatrie Zone (zone_id=3)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment) VALUES
('Salle Pédiatrie 1', 'room', 3, 'available', 1, 420, 300, 160, 110, 'Monitor pédiatrique, Instruments pédiatriques, Jouets, Chauffe-biberon'),
('Salle Pédiatrie 2', 'room', 3, 'available', 1, 600, 300, 160, 110, 'Monitor pédiatrique, Incubateur, Instruments néonatals'),
('Box Pédiatrie A', 'room', 3, 'available', 1, 420, 440, 140, 90, 'Monitor, Table à langer, Chaise parent'),
('Box Pédiatrie B', 'room', 3, 'available', 1, 580, 440, 140, 90, 'Monitor, Table à langer, Chaise parent');

-- Médecine Zone (zone_id=4)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment) VALUES
('Salle Médecine 1', 'room', 4, 'available', 1, 40, 300, 160, 110, 'Monitor, ECG, Échographe, Tensiomètre'),
('Salle Médecine 2', 'room', 4, 'available', 1, 220, 300, 160, 110, 'Monitor, ECG, Échographe, Tensiomètre'),
('Salle Médecine 3', 'room', 4, 'available', 1, 40, 440, 160, 110, 'Monitor, ECG, Tensiomètre, Stéthoscope électronique'),
('Box Médecine A', 'room', 4, 'available', 1, 220, 440, 140, 90, 'Monitor, Tensiomètre, Stéthoscope'),
('Box Médecine B', 'room', 4, 'available', 1, 380, 440, 140, 90, 'Monitor, Tensiomètre, Stéthoscope');

-- Chirurgie Zone (zone_id=5)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment) VALUES
('Salle Chirurgie 1', 'room', 5, 'available', 1, 230, 300, 160, 110, 'Monitor, Chirurgie lumineuse, Défibrillateur, Table opératoire'),
('Salle Chirurgie 2', 'room', 5, 'available', 1, 410, 300, 160, 110, 'Monitor, Chirurgie lumineuse, Défibrillateur, Table opératoire'),
('Salle Suture', 'room', 5, 'available', 1, 230, 440, 140, 90, 'Matériel suture, Anesthésie locale, Monitor'),
('Box Trauma A', 'room', 5, 'available', 1, 390, 440, 140, 90, 'Monitor, Radiographie portable, Matériel plâtre');

-- Observation Zone (zone_id=6)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment) VALUES
('Salle Observation 1', 'room', 6, 'available', 1, 40, 560, 180, 110, 'Monitor, Oxygène, Bouton appel, Tensiomètre'),
('Salle Observation 2', 'room', 6, 'available', 1, 240, 560, 180, 110, 'Monitor, Oxygène, Bouton appel, Tensiomètre'),
('Salle Observation 3', 'room', 6, 'available', 1, 440, 560, 180, 110, 'Monitor, Oxygène, Bouton appel, Tensiomètre'),
('Lit Observation A', 'bed', 6, 'available', 1, 40, 700, 100, 80, 'Monitor, Oxygène, Bouton appel'),
('Lit Observation B', 'bed', 6, 'available', 1, 160, 700, 100, 80, 'Monitor, Oxygène, Bouton appel'),
('Lit Observation C', 'bed', 6, 'available', 1, 280, 700, 100, 80, 'Monitor, Oxygène, Bouton appel');

-- Triage Zone (zone_id=1)
INSERT INTO resources (name, type, zone_id, status, capacity, position_x, position_y, width, height, equipment) VALUES
('Triage', 'emergency_space', 1, 'available', 1, 40, 30, 180, 100, 'Monitor, Défibrillateur, ECG, Tensiomètre'),
('Waiting Area', 'emergency_space', 1, 'available', 30, 260, 30, 200, 100, 'Chaises, TV, Distributeur eau, Magazines'),
('Box Triage 1', 'room', 1, 'available', 1, 480, 30, 120, 80, 'Tensiomètre, Thermomètre, Stéthoscope, Balance'),
('Box Triage 2', 'room', 1, 'available', 1, 620, 30, 120, 80, 'Tensiomètre, Thermomètre, Stéthoscope, Balance');

-- ── 3. Realistic Patients ─────────────────────────────────────────
INSERT INTO patients (national_id, first_name, last_name, birth_date, gender, phone, address) VALUES
('A123456789012', 'Mohammed', 'Alami', '1975-03-15', 'M', '+212661123456', '123 Rue Hassan II, Fès'),
('B234567890123', 'Fatima', 'Zahra', '1982-07-22', 'F', '+212662234567', '456 Avenue Mohammed V, Fès'),
('C345678901234', 'Ahmed', 'Bennani', '1968-11-08', 'M', '+212663345678', '789 Boulevard Zerktouni, Fès'),
('D456789012345', 'Khadija', 'Idrissi', '1990-05-30', 'F', '+212664456789', '321 Rue Atlas, Fès'),
('E567890123456', 'Youssef', 'Chraibi', '1955-09-12', 'M', '+212665567890', '654 Avenue Palestine, Fès'),
('F678901234567', 'Amina', 'Tazi', '1988-02-14', 'F', '+212666678901', '987 Rue Jnan Sbil, Fès'),
('G789012345678', 'Hassan', 'Fassi', '1972-06-25', 'M', '+212667789012', '147 Place Bab Ftouh, Fès'),
('H890123456789', 'Nadia', 'Berrada', '1995-12-03', 'F', '+212668890123', '258 Rue Talha Kebir, Fès'),
('I901234567890', 'Karim', 'Mansouri', '1980-08-17', 'M', '+212669901234', '369 Avenue des FAR, Fès'),
('J012345678901', 'Samira', 'El Fassi', '1978-04-28', 'F', '+212660012345', '741 Rue Moulay Ismail, Fès'),
('K123456789012', 'Omar', 'Jelloul', '1962-10-05', 'M', '+212661123789', '852 Boulevard Mohammed V, Fès'),
('L234567890123', 'Latifa', 'Bouazza', '1992-01-19', 'F', '+212662234890', '963 Rue Agdal, Fès'),
('M345678901234', 'Abdelkrim', 'Alaoui', '1970-07-08', 'M', '+212663345901', '174 Avenue Hassan II, Fès'),
('N456789012345', 'Meryem', 'Chami', '1985-03-22', 'F', '+212664456012', '285 Rue Bab Guissa, Fès'),
('O567890123456', 'Said', 'Benjelloun', '1965-11-30', 'M', '+212665567123', '396 Place Rcif, Fès');

-- ── 4. Realistic Emergency Visits with varied scenarios ────────────
DO $$
DECLARE
  v_zone_triage INTEGER;
  v_zone_dechoc INTEGER;
  v_zone_pedia INTEGER;
  v_zone_med INTEGER;
  v_zone_chir INTEGER;
  v_zone_obs INTEGER;
  v_recep_id INTEGER;
BEGIN
  SELECT id INTO v_zone_triage FROM zones WHERE name = 'Triage';
  SELECT id INTO v_zone_dechoc FROM zones WHERE name = 'Déchocage';
  SELECT id INTO v_zone_pedia FROM zones WHERE name = 'Pédiatrie';
  SELECT id INTO v_zone_med FROM zones WHERE name = 'Médecine';
  SELECT id INTO v_zone_chir FROM zones WHERE name = 'Chirurgie';
  SELECT id INTO v_zone_obs FROM zones WHERE name = 'Observation';
  SELECT id INTO v_recep_id FROM users WHERE email = 'receptionist@picu.chu.ma';

  -- Critical cases (P1) - Déchocage
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 1, NOW() - INTERVAL '15 minutes', 'Ambulance', 'Douleur thoracique sévère, difficulté respiratoire', 'in_treatment', v_recep_id, v_zone_dechoc, 'TRI-2024-001';
  
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 3, NOW() - INTERVAL '25 minutes', 'Ambulance', 'AVC suspecté, hémiplégie droite', 'in_treatment', v_recep_id, v_zone_dechoc, 'TRI-2024-002';

  -- Urgent cases (P2) - Various zones
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 5, NOW() - INTERVAL '45 minutes', 'Self', 'Douleur abdominale aiguë, fièvre élevée', 'in_treatment', v_recep_id, v_zone_med, 'TRI-2024-003';
  
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 7, NOW() - INTERVAL '1 hour', 'Ambulance', 'Fracture jambe suite chute', 'in_treatment', v_recep_id, v_zone_chir, 'TRI-2024-004';

  -- Semi-urgent cases (P3)
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 2, NOW() - INTERVAL '2 hours', 'Self', 'Céphalées sévères, nausées', 'in_treatment', v_recep_id, v_zone_med, 'TRI-2024-005';
  
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 4, NOW() - INTERVAL '2.5 hours', 'Self', 'Fièvre 39°C, toux persistante', 'in_treatment', v_recep_id, v_zone_med, 'TRI-2024-006';

  -- Pediatric cases
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 6, NOW() - INTERVAL '3 hours', 'Self', 'Fièvre élevée enfant 3 ans, déshydratation', 'in_treatment', v_recep_id, v_zone_pedia, 'TRI-2024-007';
  
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 8, NOW() - INTERVAL '3.5 hours', 'Ambulance', 'Crise d''asthme sévère enfant', 'in_treatment', v_recep_id, v_zone_pedia, 'TRI-2024-008';

  -- Non-urgent cases (P4-P5) - Observation
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 9, NOW() - INTERVAL '4 hours', 'Self', 'Douleur lombaire chronique', 'in_treatment', v_recep_id, v_zone_obs, 'TRI-2024-009';
  
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 10, NOW() - INTERVAL '4.5 hours', 'Self', 'Éruption cutanée, démangeaisons', 'in_treatment', v_recep_id, v_zone_obs, 'TRI-2024-010';

  -- Waiting for triage
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 11, NOW() - INTERVAL '10 minutes', 'Self', 'Vertiges, nausées', 'triage', v_recep_id, v_zone_triage, 'TRI-2024-011';
  
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 12, NOW() - INTERVAL '5 minutes', 'Police', 'Blessure légère main', 'triage', v_recep_id, v_zone_triage, 'TRI-2024-012';
  
  INSERT INTO emergency_visits (patient_id, arrival_time, arrival_mode, chief_complaint, status, registered_by, zone_id, unique_code)
  SELECT 13, NOW() - INTERVAL '2 minutes', 'Self', 'Anxiété, palpitations', 'arrived', v_recep_id, v_zone_triage, 'TRI-2024-013';
END $$;

-- ── 5. AI Triage Results for realistic scenarios ───────────────────
DO $$
DECLARE
  v_visit_id INTEGER;
BEGIN
  -- Critical chest pain
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-001';
  INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, justification, model_version, raw_response)
  VALUES (v_visit_id, 'P1', (SELECT id FROM zones WHERE name = 'Déchocage'), 0.95, 
          'Symptômes compatibles avec syndrome coronarien aigu. Douleur thoracique sévère avec détresse respiratoire nécessite prise en charge immédiate en déchocage.',
          'triage-model-v2.1', '{"symptoms": ["chest_pain", "shortness_of_breath"], "risk_score": 0.95}');

  -- Stroke suspicion
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-002';
  INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, justification, model_version, raw_response)
  VALUES (v_visit_id, 'P1', (SELECT id FROM zones WHERE name = 'Déchocage'), 0.92,
          'Présence d''hémiplégie suggère un AVC. Imagerie cérébrale urgente nécessaire. Priorité maximale.',
          'triage-model-v2.1', '{"symptoms": ["hemiplegia", "stroke_suspected"], "risk_score": 0.92}');

  -- Severe abdominal pain
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-003';
  INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, justification, model_version, raw_response)
  VALUES (v_visit_id, 'P2', (SELECT id FROM zones WHERE name = 'Médecine'), 0.88,
          'Douleur abdominale aiguë avec fièvre peut indiquer une pathologie chirurgicale (appendicite, cholécystite). Évaluation chirurgicale recommandée.',
          'triage-model-v2.1', '{"symptoms": ["abdominal_pain", "fever"], "risk_score": 0.88}');

  -- Leg fracture
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-004';
  INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, justification, model_version, raw_response)
  VALUES (v_visit_id, 'P2', (SELECT id FROM zones WHERE name = 'Chirurgie'), 0.94,
          'Fracture de membre nécessite réduction orthopédique et imagerie. Priorité urgente mais non critique.',
          'triage-model-v2.1', '{"symptoms": ["fracture", "trauma"], "risk_score": 0.94}');

  -- Severe headache
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-005';
  INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, justification, model_version, raw_response)
  VALUES (v_visit_id, 'P3', (SELECT id FROM zones WHERE name = 'Médecine'), 0.75,
          'Céphalées sévères avec nausées peuvent correspondre à migraine mais nécessitent exclusion de pathologie intracrânienne.',
          'triage-model-v2.1', '{"symptoms": ["headache", "nausea"], "risk_score": 0.75}');

  -- Pediatric fever
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-007';
  INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, justification, model_version, raw_response)
  VALUES (v_visit_id, 'P2', (SELECT id FROM zones WHERE name = 'Pédiatrie'), 0.85,
          'Fièvre élevée chez enfant avec signes de déshydratation nécessite réhydratation et évaluation pédiatrique urgente.',
          'triage-model-v2.1', '{"symptoms": ["fever", "dehydration", "pediatric"], "risk_score": 0.85}');

  -- Pediatric asthma
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-008';
  INSERT INTO ai_triage (visit_id, priority, zone_id, confidence, justification, model_version, raw_response)
  VALUES (v_visit_id, 'P1', (SELECT id FROM zones WHERE name = 'Pédiatrie'), 0.91,
          'Crise d''asthme sévère chez enfant nécessite bronchodilatateurs urgents et surveillance rapprochée.',
          'triage-model-v2.1', '{"symptoms": ["asthma", "respiratory_distress", "pediatric"], "risk_score": 0.91}');
END $$;

-- ── 6. Nurse Triage Decisions (some accepting AI, some overriding) ───
DO $$
DECLARE
  v_nurse1_id INTEGER;
  v_nurse2_id INTEGER;
  v_visit_id INTEGER;
  v_zone_id INTEGER;
BEGIN
  SELECT id INTO v_nurse1_id FROM users WHERE email = 'nurse1@picu.chu.ma';
  SELECT id INTO v_nurse2_id FROM users WHERE email = 'nurse2@picu.chu.ma';

  -- Accept AI for critical cases
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-001';
  SELECT id INTO v_zone_id FROM zones WHERE name = 'Déchocage';
  INSERT INTO nurse_triage (visit_id, nurse_id, priority, zone_id, notes, ai_accepted)
  VALUES (v_visit_id, v_nurse1_id, 'P1', v_zone_id, 'Concordance clinique avec IA. Patient instable, transfert immédiat en déchocage.', true);

  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-002';
  INSERT INTO nurse_triage (visit_id, nurse_id, priority, zone_id, notes, ai_accepted)
  VALUES (v_visit_id, v_nurse1_id, 'P1', v_zone_id, 'AVC confirmé cliniquement. Accord avec recommandation IA.', true);

  -- Override AI for abdominal pain (upgrade to P1 due to patient condition)
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-003';
  SELECT id INTO v_zone_id FROM zones WHERE name = 'Médecine';
  INSERT INTO nurse_triage (visit_id, nurse_id, priority, zone_id, notes, ai_accepted)
  VALUES (v_visit_id, v_nurse2_id, 'P1', v_zone_id, 'Surélévation priorité à P1: abdomen chirurgical, signes d''irritation péritonéale.', false);

  -- Accept AI for fracture
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-004';
  SELECT id INTO v_zone_id FROM zones WHERE name = 'Chirurgie';
  INSERT INTO nurse_triage (visit_id, nurse_id, priority, zone_id, notes, ai_accepted)
  VALUES (v_visit_id, v_nurse2_id, 'P2', v_zone_id, 'Fracture tibia-fibula confirmée radiographie. Accord IA.', true);

  -- Accept AI for headache
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-005';
  INSERT INTO nurse_triage (visit_id, nurse_id, priority, zone_id, notes, ai_accepted)
  VALUES (v_visit_id, v_nurse1_id, 'P3', v_zone_id, 'Migraine avec aura. Exclusion scanner non nécessaire actuellement.', true);

  -- Pediatric cases
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-007';
  SELECT id INTO v_zone_id FROM zones WHERE name = 'Pédiatrie';
  INSERT INTO nurse_triage (visit_id, nurse_id, priority, zone_id, notes, ai_accepted)
  VALUES (v_visit_id, v_nurse1_id, 'P2', v_zone_id, 'Déshydratation modérée. Réhydratation orale commencée. Surveillance pédiatrique.', true);

  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-008';
  INSERT INTO nurse_triage (visit_id, nurse_id, priority, zone_id, notes, ai_accepted)
  VALUES (v_visit_id, v_nurse1_id, 'P1', v_zone_id, 'Crise d''asthme sévère: SatO2 88%, tirage. Nécessite oxygène et bronchodilatateurs.', true);
END $$;

-- ── 7. Queue Management ────────────────────────────────────────────
DO $$
DECLARE
  v_visit_id INTEGER;
  v_zone_id INTEGER;
  v_position INTEGER := 1;
BEGIN
  -- Add triaged patients to queue
  FOR v_visit_id, v_zone_id IN 
    SELECT ev.id, ev.zone_id 
    FROM emergency_visits ev 
    JOIN nurse_triage nt ON ev.id = nt.visit_id 
    WHERE ev.status = 'in_treatment'
    ORDER BY ev.arrival_time
  LOOP
    INSERT INTO queue (visit_id, priority, queue_position, estimated_minutes, zone_id)
    VALUES (v_visit_id, 
            (SELECT priority FROM nurse_triage WHERE visit_id = v_visit_id),
            v_position,
            CASE 
              WHEN (SELECT priority FROM nurse_triage WHERE visit_id = v_visit_id) = 'P1' THEN 0
              WHEN (SELECT priority FROM nurse_triage WHERE visit_id = v_visit_id) = 'P2' THEN 15
              WHEN (SELECT priority FROM nurse_triage WHERE visit_id = v_visit_id) = 'P3' THEN 45
              WHEN (SELECT priority FROM nurse_triage WHERE visit_id = v_visit_id) = 'P4' THEN 90
              ELSE 120
            END,
            v_zone_id);
    v_position := v_position + 1;
  END LOOP;
END $$;

-- ── 8. Resource Assignments ────────────────────────────────────────
DO $$
DECLARE
  v_admin_id INTEGER;
  v_visit_id INTEGER;
  v_resource_id INTEGER;
  v_ra_id INTEGER;
BEGIN
  SELECT id INTO v_admin_id FROM users WHERE email = 'admin@picu.chu.ma';

  -- Assign critical patients to Déchocage
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-001';
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Déchoc 1';
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_id, v_resource_id, v_admin_id, NOW() - INTERVAL '12 minutes');
  UPDATE resources SET status = 'occupied' WHERE id = v_resource_id;

  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-002';
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Déchoc 2';
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_id, v_resource_id, v_admin_id, NOW() - INTERVAL '20 minutes');
  UPDATE resources SET status = 'occupied' WHERE id = v_resource_id;

  -- Assign medicine patients
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-003';
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 1';
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_id, v_resource_id, v_admin_id, NOW() - INTERVAL '40 minutes')
  RETURNING id INTO v_ra_id;
  UPDATE resources SET status = 'occupied' WHERE id = v_resource_id;

  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-005';
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 2';
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_id, v_resource_id, v_admin_id, NOW() - INTERVAL '1.5 hours')
  RETURNING id INTO v_ra_id;
  UPDATE resources SET status = 'occupied' WHERE id = v_resource_id;

  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-006';
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Box Médecine A';
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_id, v_resource_id, v_admin_id, NOW() - INTERVAL '2 hours')
  RETURNING id INTO v_ra_id;
  UPDATE resources SET status = 'occupied' WHERE id = v_resource_id;

  -- Assign surgery patients
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-004';
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Chirurgie 1';
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_id, v_resource_id, v_admin_id, NOW() - INTERVAL '55 minutes')
  RETURNING id INTO v_ra_id;
  UPDATE resources SET status = 'occupied' WHERE id = v_resource_id;

  -- Assign pediatric patients
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-007';
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Pédiatrie 1';
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_id, v_resource_id, v_admin_id, NOW() - INTERVAL '2.5 hours')
  RETURNING id INTO v_ra_id;
  UPDATE resources SET status = 'occupied' WHERE id = v_resource_id;

  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-008';
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Pédiatrie 2';
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_id, v_resource_id, v_admin_id, NOW() - INTERVAL '3 hours')
  RETURNING id INTO v_ra_id;
  UPDATE resources SET status = 'occupied' WHERE id = v_resource_id;

  -- Assign observation patients
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-009';
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Observation 1';
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_id, v_resource_id, v_admin_id, NOW() - INTERVAL '3.5 hours')
  RETURNING id INTO v_ra_id;
  UPDATE resources SET status = 'occupied' WHERE id = v_resource_id;

  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-010';
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Observation 2';
  INSERT INTO resource_assignments (visit_id, resource_id, assigned_by, start_time)
  VALUES (v_visit_id, v_resource_id, v_admin_id, NOW() - INTERVAL '4 hours')
  RETURNING id INTO v_ra_id;
  UPDATE resources SET status = 'occupied' WHERE id = v_resource_id;
END $$;

-- ── 9. Consultations with realistic medical content ───────────────
DO $$
DECLARE
  v_doctor1_id INTEGER;
  v_doctor3_id INTEGER;
  v_visit_id INTEGER;
  v_ra_id INTEGER;
BEGIN
  SELECT id INTO v_doctor1_id FROM users WHERE email = 'doctor1@picu.chu.ma';
  SELECT id INTO v_doctor3_id FROM users WHERE email = 'doctor3@picu.chu.ma';

  -- Critical chest pain consultation
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-001';
  SELECT id INTO v_ra_id FROM resource_assignments WHERE visit_id = v_visit_id;
  INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, diagnosis, notes, started_at, severity, outcome)
  VALUES (v_visit_id, v_doctor1_id, v_ra_id, 
          'Syndrome coronarien aigu STEMI antérieur', 
          'Patient masculin 49 ans, douleur thoracique oppressive depuis 2h, irradiation bras gauche. ECG: sus-décalage ST V1-V4. Troponine élevée. Thrombolyse réalisée. Transfert cathétérisme programmé.',
          NOW() - INTERVAL '10 minutes', 'critical', 'ongoing');

  -- Stroke consultation
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-002';
  SELECT id INTO v_ra_id FROM resource_assignments WHERE visit_id = v_visit_id;
  INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, diagnosis, notes, started_at, severity, outcome)
  VALUES (v_visit_id, v_doctor1_id, v_ra_id,
          'AVC ischémique sylvien gauche',
          'Patient 59 ans, hémiplégie droite brutale, aphasie. Scanner cérébral: hypodensité sylvien gauche. NIHSS: 18. Thrombolyse contre-indiquée (délai > 4h30). Prise en charge neurovasculaire.',
          NOW() - INTERVAL '18 minutes', 'critical', 'ongoing');

  -- Abdominal pain consultation
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-003';
  SELECT id INTO v_ra_id FROM resource_assignments WHERE visit_id = v_visit_id;
  INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, diagnosis, notes, started_at, severity, outcome)
  VALUES (v_visit_id, v_doctor3_id, v_ra_id,
          'Appendicite aiguë compliquée',
          'Patient 69 ans, douleur FID depuis 24h, fièvre 38.8°C, défense. Scanner: appendicite avec abcès péri-appendiculaire. Antibiothérapie + chirurgie programmée.',
          NOW() - INTERVAL '35 minutes', 'severe', 'ongoing');

  -- Fracture consultation
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-004';
  SELECT id INTO v_ra_id FROM resource_assignments WHERE visit_id = v_visit_id;
  INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, diagnosis, notes, started_at, severity, outcome)
  VALUES (v_visit_id, v_doctor3_id, v_ra_id,
          'Fracture tibia-fibula droite',
          'Patient 69 ans, chute sur trottoir. Douleur jambe droite, impotence fonctionnelle. Radiographie: fracture diaphysaire tibia. Réduction sous anesthésie, plâtre cruro-pédieux.',
          NOW() - INTERVAL '50 minutes', 'moderate', 'ongoing');

  -- Headache consultation
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-005';
  SELECT id INTO v_ra_id FROM resource_assignments WHERE visit_id = v_visit_id;
  INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, diagnosis, notes, started_at, severity, outcome)
  VALUES (v_visit_id, v_doctor1_id, v_ra_id,
          'Migraine avec aura',
          'Patiente 42 ans, céphalées hémicrâniennes droites avec photophobie, nausées. Examen neurologique normal. Traitement: triptans + antiémétiques. Surveillance.',
          NOW() - INTERVAL '1.3 hours', 'mild', 'ongoing');

  -- Pediatric fever consultation
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-007';
  SELECT id INTO v_ra_id FROM resource_assignments WHERE visit_id = v_visit_id;
  INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, diagnosis, notes, started_at, severity, outcome)
  VALUES (v_visit_id, v_doctor1_id, v_ra_id,
          'Gastroentérite aiguë avec déshydratation modérée',
          'Enfant 3 ans, fièvre 39°C depuis 48h, diarrhée, vomissements. Poids -5%. Réhydratation orale SRO. Surveillance diurèse.',
          NOW() - INTERVAL '2.3 hours', 'moderate', 'ongoing');

  -- Pediatric asthma consultation
  SELECT id INTO v_visit_id FROM emergency_visits WHERE unique_code = 'TRI-2024-008';
  SELECT id INTO v_ra_id FROM resource_assignments WHERE visit_id = v_visit_id;
  INSERT INTO consultations (visit_id, doctor_id, resource_assignment_id, diagnosis, notes, started_at, severity, outcome)
  VALUES (v_visit_id, v_doctor1_id, v_ra_id,
          'Crise d''asthme sévère',
          'Enfant 7 ans, antécédents d''asthme, crise actuelle avec SatO2 88%, tirage, sibilants diffus. Traitement: oxygène, bronchodilatateurs en continu, corticoïdes. Amélioration progressive.',
          NOW() - INTERVAL '2.8 hours', 'severe', 'ongoing');
END $$;

-- ── 10. Staff Assignments to Resources ────────────────────────────
DO $$
DECLARE
  v_admin_id INTEGER;
  v_doctor1_id INTEGER;
  v_doctor3_id INTEGER;
  v_nurse1_id INTEGER;
  v_nurse2_id INTEGER;
  v_nurse4_id INTEGER;
  v_resource_id INTEGER;
BEGIN
  SELECT id INTO v_admin_id FROM users WHERE email = 'admin@picu.chu.ma';
  SELECT id INTO v_doctor1_id FROM users WHERE email = 'doctor1@picu.chu.ma';
  SELECT id INTO v_doctor3_id FROM users WHERE email = 'doctor3@picu.chu.ma';
  SELECT id INTO v_nurse1_id FROM users WHERE email = 'nurse1@picu.chu.ma';
  SELECT id INTO v_nurse2_id FROM users WHERE email = 'nurse2@picu.chu.ma';
  SELECT id INTO v_nurse4_id FROM users WHERE email = 'nurse4@picu.chu.ma';

  -- Déchocage assignments
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Déchoc 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor1_id, v_admin_id, 'main_doctor', 'Médecin responsable Déchocage');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Déchoc 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor1_id, v_admin_id, 'main_doctor', 'Médecin responsable Déchocage');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Espace Réanimation A';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor1_id, v_admin_id, 'main_doctor', 'Médecin responsable Réanimation');
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor3_id, v_admin_id, 'doctor', 'Médecin associé Réanimation');
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_nurse1_id, v_admin_id, 'nurse', 'Infirmière référente Réanimation');
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_nurse2_id, v_admin_id, 'nurse', 'Infirmier Réanimation');

  -- Médecine assignments
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor1_id, v_admin_id, 'main_doctor', 'Médecin référent Médecine');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor3_id, v_admin_id, 'main_doctor', 'Médecin référent Médecine');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Médecine 3';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor1_id, v_admin_id, 'doctor', 'Médecin associé Médecine');

  -- Chirurgie assignments
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Chirurgie 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor3_id, v_admin_id, 'main_doctor', 'Médecin référent Chirurgie');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Chirurgie 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor3_id, v_admin_id, 'doctor', 'Médecin associé Chirurgie');

  -- Pédiatrie assignments
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Pédiatrie 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor1_id, v_admin_id, 'main_doctor', 'Médecin référent Pédiatrie');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Pédiatrie 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_doctor1_id, v_admin_id, 'doctor', 'Médecin associé Pédiatrie');

  -- Observation assignments (nurses only)
  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Observation 1';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_nurse2_id, v_admin_id, 'nurse', 'Infirmier surveillance Observation');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Observation 2';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_nurse4_id, v_admin_id, 'nurse', 'Infirmier surveillance Observation');

  SELECT id INTO v_resource_id FROM resources WHERE name = 'Salle Observation 3';
  INSERT INTO room_doctor_assignments (resource_id, doctor_id, assigned_by, role, notes)
  VALUES (v_resource_id, v_nurse2_id, v_admin_id, 'nurse', 'Infirmier surveillance Observation');
END $$;

-- ── 11. Staff Availability ─────────────────────────────────────────
DO $$
DECLARE
  v_doctor1_id INTEGER;
  v_doctor3_id INTEGER;
  v_nurse1_id INTEGER;
  v_nurse2_id INTEGER;
  v_nurse4_id INTEGER;
  v_zone_dechoc INTEGER;
  v_zone_med INTEGER;
  v_zone_pedia INTEGER;
  v_zone_obs INTEGER;
BEGIN
  SELECT id INTO v_doctor1_id FROM users WHERE email = 'doctor1@picu.chu.ma';
  SELECT id INTO v_doctor3_id FROM users WHERE email = 'doctor3@picu.chu.ma';
  SELECT id INTO v_nurse1_id FROM users WHERE email = 'nurse1@picu.chu.ma';
  SELECT id INTO v_nurse2_id FROM users WHERE email = 'nurse2@picu.chu.ma';
  SELECT id INTO v_nurse4_id FROM users WHERE email = 'nurse4@picu.chu.ma';
  
  SELECT id INTO v_zone_dechoc FROM zones WHERE name = 'Déchocage';
  SELECT id INTO v_zone_med FROM zones WHERE name = 'Médecine';
  SELECT id INTO v_zone_pedia FROM zones WHERE name = 'Pédiatrie';
  SELECT id INTO v_zone_obs FROM zones WHERE name = 'Observation';

  INSERT INTO staff_availability (user_id, status, started_at, zone_id) VALUES
  (v_doctor1_id, 'available', NOW() - INTERVAL '8 hours', v_zone_dechoc),
  (v_doctor3_id, 'available', NOW() - INTERVAL '6 hours', v_zone_med),
  (v_nurse1_id, 'available', NOW() - INTERVAL '7 hours', v_zone_pedia),
  (v_nurse2_id, 'available', NOW() - INTERVAL '7 hours', v_zone_obs),
  (v_nurse4_id, 'available', NOW() - INTERVAL '6 hours', v_zone_obs);
END $$;

-- ── 12. Sample Prescriptions ──────────────────────────────────────
DO $$
DECLARE
  v_doctor1_id INTEGER;
  v_doctor3_id INTEGER;
  v_consultation_id INTEGER;
BEGIN
  SELECT id INTO v_doctor1_id FROM users WHERE email = 'doctor1@picu.chu.ma';
  SELECT id INTO v_doctor3_id FROM users WHERE email = 'doctor3@picu.chu.ma';

  -- Prescription for stroke patient
  SELECT c.id INTO v_consultation_id FROM consultations c 
  JOIN emergency_visits ev ON c.visit_id = ev.id 
  WHERE ev.unique_code = 'TRI-2024-002';
  
  INSERT INTO prescriptions (consultation_id, doctor_id) VALUES (v_consultation_id, v_doctor1_id);
  
  INSERT INTO prescription_items (prescription_id, medication_name, dosage, frequency, duration)
  SELECT id, 'Aspirine 500mg', '500mg', '1 fois par jour', '7 jours'
  FROM prescriptions ORDER BY id DESC LIMIT 1;
  
  INSERT INTO prescription_items (prescription_id, medication_name, dosage, frequency, duration)
  SELECT id, 'Clopidogrel 75mg', '75mg', '1 fois par jour', '30 jours'
  FROM prescriptions ORDER BY id DESC LIMIT 1;

  INSERT INTO prescription_items (prescription_id, medication_name, dosage, frequency, duration)
  SELECT id, 'Atorvastatine 40mg', '40mg', '1 fois le soir', '30 jours'
  FROM prescriptions ORDER BY id DESC LIMIT 1;

  -- Prescription for abdominal pain patient
  SELECT c.id INTO v_consultation_id FROM consultations c 
  JOIN emergency_visits ev ON c.visit_id = ev.id 
  WHERE ev.unique_code = 'TRI-2024-003';
  
  INSERT INTO prescriptions (consultation_id, doctor_id) VALUES (v_consultation_id, v_doctor3_id);
  
  INSERT INTO prescription_items (prescription_id, medication_name, dosage, frequency, duration)
  SELECT id, 'Amoxicilline/Acide clavulanique 1g', '1g IV', '3 fois par jour', '7 jours'
  FROM prescriptions ORDER BY id DESC LIMIT 1;
  
  INSERT INTO prescription_items (prescription_id, medication_name, dosage, frequency, duration)
  SELECT id, 'Métoclopramide 10mg', '10mg IV', '3 fois par jour', '3 jours'
  FROM prescriptions ORDER BY id DESC LIMIT 1;

  INSERT INTO prescription_items (prescription_id, medication_name, dosage, frequency, duration)
  SELECT id, 'Paracétamol 1g', '1g IV', '4 fois par jour', '5 jours'
  FROM prescriptions ORDER BY id DESC LIMIT 1;

  -- Prescription for pediatric asthma
  SELECT c.id INTO v_consultation_id FROM consultations c 
  JOIN emergency_visits ev ON c.visit_id = ev.id 
  WHERE ev.unique_code = 'TRI-2024-008';
  
  INSERT INTO prescriptions (consultation_id, doctor_id) VALUES (v_consultation_id, v_doctor1_id);
  
  INSERT INTO prescription_items (prescription_id, medication_name, dosage, frequency, duration)
  SELECT id, 'Salbutamol nébulisation', '2.5mg', '4 fois par jour', '5 jours'
  FROM prescriptions ORDER BY id DESC LIMIT 1;
  
  INSERT INTO prescription_items (prescription_id, medication_name, dosage, frequency, duration)
  SELECT id, 'Prednisolone 2mg/kg', '2mg/kg', '1 fois par jour', '5 jours'
  FROM prescriptions ORDER BY id DESC LIMIT 1;

  INSERT INTO prescription_items (prescription_id, medication_name, dosage, frequency, duration)
  SELECT id, 'Paracétamol sirop 15mg/kg', '15mg/kg', '4 fois par jour si fièvre', '3 jours'
  FROM prescriptions ORDER BY id DESC LIMIT 1;
END $$;

COMMIT;
