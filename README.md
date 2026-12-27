# Shadow Cabinet

A private, real-time hidden-role web game for 5 to 10 players. The full spec, rules and build order are in [PLAN.md](PLAN.md).

## Play locally

```bash
npm install
npm run dev
```

- **Whole game on one screen:** open http://localhost:3000/dev/seats and press New game. Every seat is shown side by side. This page only exists in development.
- **Like real players:** open http://localhost:3000, create a room, and join from other browsers or private windows (each needs its own cookies).

With no environment variables set, rooms are kept in memory: they vanish when the server restarts, and browsers poll for changes about once a second.

## Supabase and deployment

1. Create a Supabase project and run [supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql) in its SQL editor.
2. Copy [.env.example](.env.example) to `.env.local` and fill in the three values (set the same three in Vercel).
3. With those set, rooms are stored in Supabase and browsers get a Realtime ping on every change, with a 5-second poll as a fallback.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server at http://localhost:3000 |
| `npm test` | Run the Vitest suite once (engine rules, random games, views, rooms) |
| `node scripts/http-game.mjs` | Play a whole game over HTTP against the running server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run build` | Production build |

## Where things are

- `src/engine/` – the rules as pure functions (`applyAction`, `viewFor`), with tests.
- `src/server/` – rooms, identity cookie, storage (Supabase or memory), Realtime ping.
- `src/app/` – pages and the four API routes.
- `src/components/` – screens.
- `src/theme.ts` – the title and every team, role and policy name shown on screen.

## Credit

The rules follow Secret Hitler by Goat, Wolf, & Cabbage, which is licensed CC BY-NC-SA 4.0. This is a private, non-commercial adaptation with its own name, wording and visuals.
