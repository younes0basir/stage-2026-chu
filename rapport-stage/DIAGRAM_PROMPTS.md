# Prompts pour générer les diagrammes du rapport

> Utilisez ces prompts avec un outil de génération de diagrammes (Fabric/diag, Mermaid/Mermaid Live, PlantUML, Draw.io, ou un LLM type ChatGPT/Claude/Gemini) puis **exportez en PNG** dans `rapport-stage/images/` avec le nom exact indiqué.
>
> Format attendu : haute résolution, texte lisible, palette professionnelle médicale (bleu/cyan hospitalier), fond blanc.

---

## 1. Diagramme de cas d'utilisation → `use_case_diagram.png`

**Prompt Mermaid** (à copier tel quel dans Mermaid Live, puis exporter en PNG) :

```
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#e8f0fe','primaryBorderColor':'#1a73e8','primaryTextColor':'#202124','lineColor':'#5f6368'}}}%%
flowchart LR
    subgraph U1[PICU - Plateforme de Coordination des Urgences]
        UC1[UC1 Authentication]
        UC2[UC2 Gestion des patients]
        UC3[UC3 Triage infirmier]
        UC4[UC4 Triage assisté par IA]
        UC5[UC5 Gestion des ressources]
        UC6[UC6 Consultation médicale]
        UC7[UC7 Réaffectation médicale]
        UC8[UC8 Suivi patient par code unique]
        UC9[UC9 Supervision chef de service]
    end

    Receptionniste((Receptionniste)) --> UC1
    Receptionniste --> UC2
    Receptionniste --> UC5
    Infirmier((Infirmier)) --> UC1
    Infirmier --> UC3
    Infirmier --> UC5
    Medecin((Medecin)) --> UC1
    Medecin --> UC6
    Medecin --> UC7
    Chef((Chef de service)) --> UC1
    Chef --> UC9
    Admin((Administrateur)) --> UC1
    Admin --> UC5
    Patient((Patient)) --> UC8
    IA((Systeme IA)) --> UC4
    UC3 -.incude.-> UC4
```

**Prompt texte** (si génération par LLM/image) :
> « Générez un diagramme de cas d'utilisation UML professionnel pour une plateforme hospitalière d'urgences nommée "PICU". Système : PICU (Plateforme Intelligente de Coordination des Urgences). Acteurs : Réceptionniste, Infirmier, Médecin, Chef de service, Administrateur, Patient et Système IA. Cas d'utilisation : Authentification, Gestion des patients, Triage infirmier, Triage assisté par IA (inclut Triage infirmier), Gestion des ressources, Consultation médicale, Réaffectation médicale, Suivi patient par code unique, Supervision de service. Style : fond blanc, couleurs bleu médical, texte lisible, haute résolution, layout horizontal. Nom de fichier attendu : use_case_diagram.png. »

---

## 2. Diagramme de séquence → `sequence_diagram.png`

Flux : enregistrement d'un patient (Réceptionniste → Frontend → API → PostgreSQL, + IA en arrière-plan).

**Prompt Mermaid** :

```
sequenceDiagram
    participant R as Receptionniste
    participant F as Frontend React
    participant A as API Express
    participant IA as Service IA Triage
    participant DB as PostgreSQL

    R->>F: Saisit identité + motif de consultation
    F->>A: POST /api/patients
    A->>DB: INSERT patients
    DB-->>A: patient_id
    A->>A: POST /api/visits (code unique)
    A->>DB: INSERT emergency_visits (status=waiting)
    DB-->>A: visit_id
    par Triage IA en arriere-plan
        A->>IA: getTriageRecommendation(motif)
        IA-->>A: priorite (P1-P5) + zone
        A->>DB: INSERT ai_triage
    end
    A-->>F: 201 {visit_id, code}
    F-->>R: Confirmation + code unique
```

**Prompt texte** :
> « Générez un diagramme de séquence UML en français pour l'enregistrement d'un patient dans la plateforme PICU. Acteurs/objets : Réceptionniste, Frontend React, API Express, Service IA de Triage, PostgreSQL. Étapes : 1) Le réceptionniste saisit l'identité et le motif ; 2) POST /api/patients ; 3) insertion dans patients ; 4) création de la visite avec code unique et statut waiting ; 5) en parallèle, le service IA propose priorité (P1–P5) et zone puis insère ai_triage ; 6) réponse 201 avec numéro de visite et code unique. Style : fond blanc, bleu médical, flèches claires, haute résolution. Nom de fichier attendu : sequence_diagram.png. »

---

## 3. Diagramme d'activité → `activity_diagram.png`

Circuit complet de triage et prise en charge.

**Prompt Mermaid** :

```
stateDiagram-v2
    [*] --> Arrivee_patient : Patient arrive aux urgences
    Arrivee_patient --> Enregistrement : Receptionniste
    Enregistrement --> Triage_IA : Motif saisi
    Triage_IA --> Validation_infirmier : Proposition P1-P5 + zone
    Validation_infirmier --> Correction : Proposition incoherente
    Correction --> Triage_valide
    Validation_infirmier --> Triage_valide : Validation accepce
    Triage_valide --> File_attente : Insertion en queue par zone
    File_attente --> Appel_patient : Appel selon priorite
    Appel_patient --> Consultation : Orientation salle + medecin
    Consultation --> Reaffectation : Ereur d'orientation ?
    Reaffectation --> File_attente : Rearfectation medicale
    Consultation --> Sortie : Fin de prise en charge
    Sortie --> [*]
```

**Prompt texte** :
> « Générez un diagramme d'activité UML en français du circuit de triage des urgences de la plateforme PICU. Étapes : arrivée du patient → enregistrement par le réceptionniste → triage assisté par IA (proposition priorité P1–P5 et zone) → validation/correction par l'infirmier → insertion en file d'attente par zone et priorité → appel du patient → consultation médicale avec orientation salle/médecin → en cas d'erreur d'orientation, réaffectation médicale puis reconduite en file d'attente → sinon sortie. Style : fond blanc, bleu médical, nœuds de décision en losange, haute résolution. Nom de fichier attendu : activity_diagram.png. »

---

## 4. Diagramme de classes → `class_diagram.png`

**Prompt Mermaid** (classes + associations principales) :

```
classDiagram
    class User {
        -id : int
        -name : string
        -email : string
        -password_hash : string
        -role : string
        -is_active : boolean
    }
    class Patient {
        -id : int
        -first_name : string
        -last_name : string
        -cin : string
        -phone : string
        -birth_date : date
    }
    class EmergencyVisit {
        -id : int
        -status : string
        -code : string
        -zone_id : int (FK)
        -arrived_at : timestamp
    }
    class Zone {
        -id : int
        -name : string
    }
    class AiTriage {
        -id : int
        -priority : string
        -confidence : float
        -recommendation : string
    }
    class NurseTriage {
        -id : int
        -ai_accepted : boolean
        -final_priority : string
    }
    class Resource {
        -id : int
        -type : string
        -name : string
        -status : string
        -parent_resource_id : int (FK)
    }
    class Queue {
        -id : int
        -position : int
        -called_at : timestamp
    }
    class Consultation {
        -id : int
        -started_at : timestamp
        -ended_at : timestamp
        -diagnosis : string
        -outcome : string
    }
    class PatientEventLog {
        -id : int
        -event_type : string
        -created_at : timestamp
    }

    User "1" --> "0..*" EmergencyVisit : traite
    Patient "1" --> "0..*" EmergencyVisit : effectue
    EmergencyVisit "1" --> "1" AiTriage : possede
    EmergencyVisit "1" --> "0..1" NurseTriage : possede
    EmergencyVisit "*" --> "1" Zone : appartient
    EmergencyVisit "1" --> "0..1" Queue : place en attente
    EmergencyVisit "1" --> "0..*" Consultation : donne lieu
    Resource "*" --> "0..1" Resource : parent/enfant
    EmergencyVisit "1" --> "0..*" PatientEventLog : journalise
    User "1" --> "0..*" Consultation : realise
```

**Prompt texte** :
> « Générez un diagramme de classes UML en français pour la plateforme PICU. Classes : User (id, name, email, password_hash, role, is_active), Patient (id, first_name, last_name, cin, phone, birth_date), EmergencyVisit (id, status, code, zone_id, arrived_at), Zone (id, name), AiTriage (id, priority, confidence, recommendation), NurseTriage (id, ai_accepted, final_priority), Resource (id, type, name, status, parent_resource_id), Queue (id, position, called_at), Consultation (id, started_at, ended_at, diagnosis, outcome), PatientEventLog (id, event_type, created_at). Associations : 1 User-N vs 0..* EmergencyVisit ; 1 Patient vs 0..* EmergencyVisit ; 1 EmergencyVisit vs 1 AiTriage ; 1 EmergencyVisit vs 0..1 NurseTriage ; * EmergencyVisit vs 1 Zone ; 1 EmergencyVisit vs 0..1 Queue ; 1 EmergencyVisit vs 0..* Consultation ; Ressource parent-enfant ; 1 EmergencyVisit vs 0..* PatientEventLog ; 1 User vs 0..* Consultation. Multiplicités visibles. Style : fond blanc, bleu médical, haute résolution, texte lisible. Nom de fichier attendu : class_diagram.png. »

---

## 5. Diagramme d'architecture (optionnel) → `architecture_picu.png`

**Prompt Mermaid** (architecture 3 couches) :

```mermaid
flowchart TB
    subgraph Presentation[PRESENTATION - React 19 + Vite + TailwindCSS]
        P1[Dashboards par role]
        P2[File d'attente]
        P3[Suivi patient web/mobile]
    end
    subgraph Application[APPLICATION - Node.js + Express]
        A1[API REST /api/*]
        A2[Socket.IO temps reel]
        A3[Service IA Triage]
        A4[RBAC + JWT]
    end
    subgraph Data[DONNEES - PostgreSQL]
        D1[patients / visits]
        D2[queue / resources]
        D3[ai_triage / consultations]
    end

    P1 --> A1
    P2 --> A1
    P3 --> A1
    A1 --> A2
    A4 --> A1
    A3 --> A1
    A1 --> D1
    A1 --> D2
    A1 --> D3
```

**Prompt texte** :
> « Générez un diagramme d'architecture en trois couches pour la plateforme PICU. Couche Présentation : React 19 + Vite + TailwindCSS avec dashboards par rôle, file d'attente, suivi patient web/mobile. Couche Application : Node.js + Express avec API REST /api/*, Socket.IO temps réel, Service IA de Triage, RBAC + JWT. Couche Données : PostgreSQL (patients/visits, queue/resources, ai_triage/consultations). Flèches entre les couches. Style : fond blanc, bleu médical, haute résolution. Nom de fichier attendu : architecture_picu.png. »

---

## Bonnes pratiques d'export

1. **Mermaid Live** : collez le bloc ```mermaid```, puis *Export as PNG* (échelle 3x pour la qualité).
2. **PlantUML / Draw.io** : transformez le prompt texte en diagramme, puis export PNG haute résolution.
3. **Largeur/qualité** : PNG ≥ 1200 px de large pour un rendu net dans le PDF.
4. **Nom exact** : respectez le nom de fichier indiqué, sans espaces ni accents, déposé dans `rapport-stage/images/`.
5. Après dépôt, le rapport intègre automatiquement l'image (mécanisme `\IfFileExists`). Voir `images/IMAGES_A_UPLOADER.md`.