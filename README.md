# FUT Simulator

React/Vite foundation for a football management simulator.

## Development

```bash
npm install
npm run dev
```

The current slice contains the career start screen, local browser saves, club selection, and the first-season dashboard shell. Seed club data lives in `src/data/clubs.ts` and is intentionally isolated from the UI while the approved real-data source is defined. Routes are `/` and `/career/:saveId`.
