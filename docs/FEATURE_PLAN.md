# Sushi Racer – Wave 2 implementation plan

8 infrastructure tasks, then 18 features in 35 tasks. Written 2026-11-29 against commit `d4af205`.

This plan is the **specification** for wave 2. It is written so that one task can be built in one
session without further design work. How to run the whole project of work, including agents, is in
[HANDOFF.md](HANDOFF.md). Read that first.

## 1. Task files (do them in this order)

| File | Tasks | Delivers |
| ---- | ----- | -------- |
| [wave2/0-foundations.md](wave2/0-foundations.md) | P01–P08 | Check command, end-to-end tests, CI, refactors that ease everything after |
| [wave2/1-modes.md](wave2/1-modes.md) | F01–F06 | Foundations, Sudden Death, Fog of Rice, Daily Special, Endless Belt |
| [wave2/2-admin-content.md](wave2/2-admin-content.md) | F07–F14 | Admin control room, Passage studio, Code Kitchen, offline zip |
| [wave2/3-training.md](wave2/3-training.md) | F15–F20 | Typing history, Sensei coach, Finger X-ray, Weakness boss |
| [wave2/4-looks-rewards.md](wave2/4-looks-rewards.md) | F21–F27 | Living worlds, Theme studio, Achievements, Wardrobe, Emotes, Photo finish |
| [wave2/5-big-games.md](wave2/5-big-games.md) | F28–F35 | Belt Defense, Hungry Chef co-op, Sushi Run, release |

Out of scope: competition features (ghosts, replays, ranked, tournaments, clans, rivals, draft),
dictation, and the endless passage generator ("Infinity"). Do not build them.

## 2. Workflow (follow exactly)

1. Read this file, then open the task files in the order above and find the **first** heading that
   starts with `## [ ]`. That is your task. Do only that task.
2. Read the whole task, the "Before you start" part at the top of its file, and the files it lists
   under **Files**. Read a whole file before changing it.
3. Implement it and its tests. Keep the app runnable.
4. Run the **standard checks** (§4) and the task's **Verify** steps. Fix failures. If you cannot,
   stop and report; do not check the task off.
5. Change that heading from `## [ ]` to `## [x]`. Change nothing else in the plan.
6. Commit with the message `<TaskID>: <title>`. Stage only files you changed (never `git add -A`:
   the folder may hold large untracked files such as `trailer/`). Do not push unless the owner
   asks.
7. Reply with three lines: what you built · verification result · anything the owner must do.

How to treat this plan:

- Names written in `code` (files, types, events, routes, constants, error codes, UI strings) are
  exact. Private helpers and component internals are yours to design.
- Where this plan and `PRD.md`, `DESIGN.md` or `ARCHITECTURE.md` disagree about a wave 2 feature,
  **this plan wins**. Everything else in those documents still applies. Do not edit them.
- Where a task asks for a "Play card" or lists `routes/PlayPage.tsx`, add an entry to `MODES` in
  `apps/web/src/modes/registry.ts` (P07) instead.
- If something you need is missing, contradictory or does not match the code, **stop and ask**:
  say what, where, and your suggested fix.
- A file would pass about 300 lines: split it.

## 3. Rules that always apply

- **Offline and on-prem.** No CDNs, external APIs, remote fonts, telemetry or online services.
- **No anti-cheat.** The server trusts what clients report. Do not add checks against cheating.
- **No new dependency.** Everything here can be built with what is installed. If you think you
  need one, stop and ask.
- **Original art only:** hand-written SVG and CSS. No copied images, brands or quotes.
- **Accessibility is part of done:** labels, visible focus, full keyboard operation, reduced
  motion (both the OS setting and `.reduce-motion` on `<html>`), never colour as the only signal.
- Shared contracts, constants and game rules live **only** in `packages/shared`.
- Game rules are pure functions. Randomness is passed in or derived from a stored seed with
  `mulberry32` from `shared/src/rng.ts`. Never call `Math.random` in shared code.
- Server code under `race/`, `coop/`, `daily/` must not import Socket.IO.

## 4. Commands (PowerShell, from the project folder)

Standard checks, in this order (after P01 the single command `npm run check:fix` does all four):

```powershell
npx prettier --write . --log-level warn
```

```powershell
npm run lint
```

```powershell
npm run typecheck
```

```powershell
npm test
```

Database change (stop the dev server first, or Windows reports `EPERM`; run inside `apps/server`):

```powershell
npx prisma migrate dev --name <short_name>
```

Never run `migrate reset`, `db push --force-reset` or anything that deletes data. Every migration
must keep existing rows (give new required columns a `@default`). Tests create their own database.

Build check (stop the dev server first):

```powershell
npm run build
```

If `node` is not found, refresh the path:

```powershell
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
```

## 5. Code map

| Need | Where |
| ---- | ----- |
| Types, constants, socket events | `packages/shared/src/{types,constants,events}.ts`, exported from `index.ts` |
| Typing engine (pure) | `packages/shared/src/engine.ts` |
| Race state machine | `apps/server/src/race/Race.ts` (split and given rule hooks in P05) |
| Matchmaking, rooms | `apps/server/src/race/{RaceManager,rooms}.ts` |
| Saving results | `apps/server/src/race/persist.ts`; from P04 `src/results/recorder.ts` |
| Socket server, handlers, payload schemas | `apps/server/src/realtime/{io,handlers,schemas}.ts`; from P08 `realtime/handlers/*` and `src/server.ts` |
| Express app, routes | `apps/server/src/app.ts`, `src/http/routes/*` |
| Identity, sessions, guest claiming | `apps/server/src/auth/*` |
| Profile, leaderboard, bot ratings | `apps/server/src/stats/*` |
| Database schema | `apps/server/prisma/schema.prisma` |
| Pages and routes | `apps/web/src/routes/*`, `src/router.tsx` |
| Race screen | `apps/web/src/components/race/*` |
| Typing hooks | `apps/web/src/hooks/{useTypingEngine,useRaceSession,usePracticeSession}.ts` |
| Theme tokens, animations | `apps/web/src/styles/{tokens,index}.css` |
| Test helpers | `apps/server/test/{helpers,fixtures}.ts`, `apps/web/src/test/*` |

## 6. Recipes

**New REST route**

1. `export function xRouter(deps: Deps)` in `src/http/routes/x.ts`.
2. Validate the body and query with zod. Throw `HttpError(status, code, message)` or `notFound()`.
3. Mount in `app.ts` with `api.use(xRouter(deps))`, after `identityMiddleware`.
4. `req.identity` is always set. `req.identity.kind` is `'user'` or `'guest'`.
5. Bodies must be JSON (`requireJson`). Use POST for every change; do not use PUT or DELETE.
6. Test with supertest using `makeDeps()` and `createApp(deps)`.

**New client → server socket event**

1. Add it to `ClientToServerEvents` in `shared/src/events.ts`.
2. Add its zod schema to `realtime/schemas.ts`.
3. Register it with `socket.on(name, wrap(schemas[name], handler))`.
4. Throw `GameError(code, message)` for refusals.
5. Test with `createTestServer()`, `connectClient()` and `emitAck()`.

**New page**

1. `src/routes/XPage.tsx`, an `<h1 tabIndex={-1}>` first (focus moves to it on route change).
2. Add it to `routes` in `router.tsx`.
3. Fetch with `useApi` or `apiGet`/`apiPost`. Test with `renderRoutes` and `mockFetch`.

**New error code:** add it to `ErrorCode` in `shared/src/types.ts`.

**New field on `RacerDTO` or `RaceSnapshot`:** update the race output (`raceOutput.ts`), the
defaults in `shared/src/racer.ts` (P06), and any test that builds a snapshot by hand.

## 7. Traps in this code base

1. `useTypingEngine` rebuilds the engine when its `text` argument differs from the engine's text.
   F05 changes this; keep its new behaviour.
2. React StrictMode mounts effects twice. Socket hooks must keep the deferred-leave pattern in
   `useRaceSession` or a reload will drop the player.
3. The typing input uses a native `beforeinput` listener, not React's `onBeforeInput`.
4. The global `express.json` limit is 64 kB and runs for every API route (see F09).
5. Seeding runs at every offline-package start. It must never undo an admin's change.
6. The content security policy allows images from the app and `data:` URLs only.
7. Windows PowerShell 5.1 garbles UTF-8 with `Get-Content`/`Set-Content`. Use your editing tool.
8. Race timers use `config.timings`, and tests use `vi.useFakeTimers`.

## 8. Releases

| Release | After task | Contents |
| ------- | ---------- | -------- |
| 1.0.1 | P08 | Infrastructure only; players see a new Play page |
| 1.1 | F06 | Sudden Death, Fog of Rice, Daily Special, Endless Belt |
| 1.2 | F14 | Admin room, Passage studio, Code Kitchen, offline zip |
| 1.3 | F20 | Sensei, Finger X-ray, Weakness boss |
| 1.4 | F27 | Worlds, Theme studio, achievements, wardrobe, emotes, photo finish |
| 2.0 | F35 | Belt Defense, Hungry Chef, Sushi Run |

## 9. Starting the work

Use the start prompt in [HANDOFF.md](HANDOFF.md) §1.
