# PICU Mobile — Suivi patient

Application mobile **Expo** de la plateforme PICU : suivi du parcours patient en temps réel par code unique.

## Fonctionnalités

- Suivi de la visite par **code unique** (statut : en attente, triage, consultation, sortie).
- Arrêt automatique de l'actualisation sur les statuts terminaux (sortie, transfert, départ).
- Synchronisation des dashboards soignants via Socket.IO.

## Démarrage

```bash
npm install
npx expo start        # ouvrir avec Expo Go, émulateur ou build dev
```

## Scripts

| Script | Description |
|--------|-------------|
| `npm start` | Démarrage Expo |
| `npm run android` | Lancement émulateur Android |
| `npm run ios` | Lancement simulateur iOS |
| `npm run web` | Lancement version web |
| `npm run lint` | Analyse statique (eslint) |

> ⚠️ L'API Expo a évolué : consulter la documentation de la version `~54.0.0` avant de modifier le code — voir `AGENTS.md`.