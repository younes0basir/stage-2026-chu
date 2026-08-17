# PICU Backend

Express.js API server for the PICU (Plateforme Intelligente de Coordination des Urgences) emergency department platform. Includes PostgreSQL persistence, JWT auth, Socket.IO real-time updates, and AI triage.

## Installation

```bash
npm install
```

## Configuration

1. Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

2. Update `.env` with your PostgreSQL credentials and secrets.

## Usage

```bash
npm start      # production
npm run dev    # development with nodemon
```

The server runs on port 5000 by default.

## Scripts

- `npm run test:triage` — benchmark triage faithfulness against the CSV dataset
- `npm run test:circuit` — end-to-end test of doctor reassignment flow

## API Endpoints

- `GET /` — API welcome message
- `GET /health` — database health check
- `GET /debug` — system diagnostics
- `GET /api/*` — REST API (auth, patients, visits, triage, queue, etc.)
- `WS /` — Socket.IO real-time events

## Project Structure

- `server.js` — HTTP server, Socket.IO, and route mounting
- `config/database.js` — PostgreSQL connection pool
- `routes/` — API route handlers
- `services/` — business logic (triage, queue, reassignment)
- `middleware/` — auth, role checks, error handling
- `migrations/` — SQL migration scripts
