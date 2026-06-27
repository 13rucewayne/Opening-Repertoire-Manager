# Chess Openings Trainer

A mobile app (Android/iOS) for building and managing chess opening repertoires, with interactive board move input and PGN file export.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- Required env: `DATABASE_URL` — Postgres connection string (not yet used)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo (SDK 54), Expo Router, React Native
- State: React Context + AsyncStorage (no backend DB needed)
- Chess logic: chess.js
- File export: expo-file-system (SAF on Android), expo-sharing
- API: Express 5 (scaffolded, not yet used)
- Validation: Zod (`zod/v4`), `drizzle-zod`

## Where things live

- `artifacts/chess-trainer/` — the Expo mobile app
- `artifacts/chess-trainer/contexts/RepertoireContext.tsx` — all repertoire state, CRUD, auto-save
- `artifacts/chess-trainer/components/ChessBoard.tsx` — interactive chess board component
- `artifacts/chess-trainer/utils/pgn.ts` — PGN generation from repertoire lines
- `artifacts/chess-trainer/utils/storage.ts` — file system operations (SAF, sharing)
- `artifacts/chess-trainer/types/index.ts` — shared TypeScript types
- App screens: `app/(tabs)/index.tsx` (repertoire list), `app/(tabs)/settings.tsx`, `app/repertoire/[id].tsx`, `app/board.tsx`
- `lib/api-spec/openapi.yaml` — OpenAPI spec (health check only)

## Product

- Create multiple repertoires as White or Black
- Enter moves by tapping pieces on an interactive chess board
- Navigate through lines (prev/next/start/end) to review or extend
- Auto-saves PGN files to internal storage whenever lines are modified
- Android SAF folder selection: user picks any folder on their device for auto-save
- Share/export individual or all PGN files via Android share sheet
- Monthly backup reminder: alert shown on app launch after 30+ days without a reminder

## Architecture decisions

- All data stored in AsyncStorage (no backend DB) — chess repertoires don't need server sync
- PGN files are always saved to internal app storage AND optionally to a user-chosen SAF directory
- Board editor uses chess.js for move validation; moves stored as `{san, from, to}` objects
- Backup reminder is an in-app Alert (no push notifications needed, works in Expo Go)
- Auto-promotes to queen (simplest approach for a repertoire builder)

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- expo-file-system must be ~19.0.23 and expo-sharing must be ~14.0.8 for Expo SDK 54 compatibility
- StorageAccessFramework (SAF) folder selection is Android-only; iOS users use the Share button
- Board is disabled for navigation when cursor < moves.length (only add moves at end of line)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
