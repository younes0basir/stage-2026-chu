<div align="center">

# PICU

### Plateforme Intelligente de Coordination des Urgences

**Digitalisation du flux des urgences au CHU Hassan II de Fès** — enregistrement rapide, triage assisté IA, file d'attente temps réel, orientation patient et pilotage des ressources.

`React 19` · `Vite` · `Node.js` · `Express` · `PostgreSQL` · `Socket.IO` · `Expo`

</div>

---

## Vue d'ensemble

PICU digitalise le circuit des urgences de bout en bout :

| Étape | Action |
|------|--------|
| 1 | Enregistrement rapide du patient et création de la visite |
| 2 | Pré-triage **IA** en arrière-plan (priorité P1–P5, zone, confiance) |
| 3 | Apparition en **file d'attente** opérationnelle sans blocage infirmier |
| 4 | **Appel & orientation** automatique vers salle + médecin disponible |
| 5 | **Consultation** médicale, libération des ressources, mise à jour temps réel |

L'IA **assiste, l'humain décide** : l'infirmier valide ou corrige le triage, le médecin peut réaffecter le patient vers une autre spécialité. Chaque décision est tracée.

## Architecture

```plaintext
┌──────────────────────────┐        ┌──────────────────────────┐        ┌────────────────┐
│   FRONTEND  React+Vite   │  REST │   BACKEND   Express.js    │  SQL  │   PostgreSQL   │
│   Dashboards par rôle    │──────▶│   API /api/*  + JWT       │──────▶│  patients,     │
│   File d'attente temps   │◀──────│   Socket.IO  temps réel   │◀──────│  visits, queue,│
│   réel + suivi patient   │  WS   │   Service IA de triage    │       │  resources,    │
└──────────────────────────┘        └──────────────────────────┘        │  ai_triage     │
                                                                        └────────────────┘
        my-app (Expo) — application mobile patient / soignant
```

## Rôles métier

| Rôle | Tableau de bord |
|------|-----------------|
| **Accueil** | Création patient + visite, file d'attente, appel & orientation |
| **Infirmier** | Validation / correction du triage IA, salles & lits |
| **Médecin** | Patients actifs, consultations, réaffectation, sortie |
| **Chef** | Supervision opérationnelle globale, statistiques zones |
| **Admin** | Utilisateurs, ressources, configuration système |

## Fonctionnalités clés

- **Triage assisté IA** : cascade fast-lookup → règles cliniques → LLM, avec fallback déterministe et badge de source.
- **File d'attente stricte** : seuls les patients réellement en attente sont affichés, triés par priorité et zone.
- **Orientation automatique** : salle disponible + médecin le moins chargé, sinon fallback explicite.
- **Synchronisation temps réel** : événements `queue:updated`, `visit:status_changed`, `dashboard:snapshot`.
- **Suivi patient** : page publique par code unique (web) + application mobile Expo.
- **Traçabilité** : `patient_event_logs` + `audit_logs`, contraintes SQL d'intégrité.

## Démarrage rapide

### Prérequis

- Node.js ≥ 18
- PostgreSQL (base `urgence`)
- Compte API LLM (optionnel, fallback règles sinon)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env      # renseigner DB_USER, DB_PASSWORD, JWT_SECRET
npm run dev               # http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev               # http://localhost:5173
```

### 3. Application mobile (optionnel)

```bash
cd my-app
npm install
npx expo start
```

## Scripts

| Répertoire | Script | Description |
|-----------|--------|-------------|
| `backend` | `npm start` | Serveur de production |
| `backend` | `npm run dev` | Serveur de développement (nodemon) |
| `backend` | `npm run test:triage` | Benchmark de fidélité du triage IA |
| `backend` | `npm run test:circuit` | Test du workflow complet (réaffectation) |
| `frontend` | `npm run dev` | Serveur Vite de développement |
| `frontend` | `npm run build` | Build de production |
| `frontend` | `npm run lint` | Analyse statique (oxlint) |

## Variables d'environnement

| Fichier | Variable | Défaut | Description |
|---------|----------|--------|-------------|
| `frontend/.env` | `VITE_API_URL` | `http://localhost:5000/api` | Base URL de l'API REST |
| `frontend/.env` | `VITE_WS_URL` | `http://localhost:5000` | URL du serveur Socket.IO |
| `backend/.env` | `PORT` | `5000` | Port du serveur |
| `backend/.env` | `DB_*` | — | Connexion PostgreSQL |
| `backend/.env` | `JWT_SECRET` | — | Clé secrète JWT (à changer en prod) |
| `backend/.env` | `AI_API_KEY` | — | Clé du modèle LLM (optionnel) |

## Structure du projet

```plaintext
stage 2026 chu/
├─ frontend/                # Web — React 19 + Vite + TailwindCSS
│  └─ src/
│     ├─ pages/             # Dashboards par rôle
│     ├─ components/        # UI réutilisable
│     ├─ contexts/          # AuthContext, AppContext
│     └─ services/api.js    # Client API / Socket.IO
├─ backend/                 # API — Express + Socket.IO + PostgreSQL
│  ├─ routes/               # visits, queue, triage, consultations, resources
│  ├─ services/             # aiTriageService, queueService, reassign
│  ├─ middleware/           # JWT, RBAC
│  └─ migrations/           # Scripts SQL
├─ my-app/                  # Mobile — Expo (suivi patient)
└─ rapport-stage/           # Rapport LaTeX du stage
```

## Qualité & tests

- **Fidélité du triage IA** : précision zone 100 %, priorité 71,5 % (benchmark 158 cas).
- **Circuit complet** : 12 vérifications en base sur le parcours réaffectation.
- **Statuts visite alignés** : contrainte `chk_visit_status` (waiting, triaged, in_treatment, discharged, transferred, left_without_seen).

## Licence

Projet de fin d'année — Université Privée de Fès / CHU Hassan II de Fès.

---

<div align="center">
  <sub>« L'IA assiste, l'humain décide. »</sub>
</div>