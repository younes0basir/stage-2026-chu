# PICU Frontend

React + Vite web dashboard for the PICU emergency department platform. Role-based views for reception, nurses, doctors, chiefs, and administrators, with real-time updates via Socket.IO.

## Installation

```bash
npm install
```

## Configuration

Copy `.env.example` to `.env` and adjust if your backend runs on a different host or port:

```bash
cp .env.example .env
```

## Usage

```bash
npm run dev      # development server (default http://localhost:5173)
npm run build    # production build
npm run preview  # preview production build
npm run lint     # run oxlint
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_URL` | `http://localhost:5000/api` | REST API base URL |
| `VITE_WS_URL` | `http://localhost:5000` | Socket.IO server URL |

## Project Structure

- `src/pages/` — role-specific dashboards and pages
- `src/components/` — shared UI components
- `src/services/api.js` — backend API client
- `src/contexts/` — auth and app state
- `src/hooks/` — data fetching and real-time hooks
