# Handoff – Sushi Racer (written 2026-11-28)

Read this **once, before your first task**, together with `CLAUDE.md`. It records the state of the code, the patterns already in place, and lessons learned. The specs (`PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `TASKS.md`) stay the source of truth. Where this file says the code differs from them, the code is right.

## 1. Where things stand

- **Done and committed:** T01–T23, plus **T22a** (typing report: speed heatmap + keyboard, DESIGN §4.12, added at the owner's request).
- **In progress:** **T24 – Private rooms (server)**. A checkpoint commit (`T24 (part 1)`) contains the `Race`-side support only. See §5 for exactly what's left. Do not check T24 off until §5 is complete.
- **Not started:** T25–T33.
- **Tests:** ~150 (shared 45, server 41, web 64). Lint, typecheck and build are green.
- **Verified by hand in a real browser:** practice, public race vs bots, results + typing report, reload mid-race (resumes at the same word), home page.

## 2. Running things (Windows, PowerShell)

```powershell
npm install
npm run db:deploy          # once: migrate + seed apps/server/prisma/sushi.db
npm run dev                # web :5173 (proxies /api and /socket.io) + api :3000
```
- `apps/server/.env` exists (copied from `.env.example`, gitignored).
- **Build while the dev server runs fails on Windows** (`EPERM … query_engine-windows.dll.node`): the running API locks Prisma's engine. Stop the dev server, then run `npm run build`.
- `.claude/launch.json` has two entries, `api` (port 3000) and `web` (port 5173), for the Claude desktop preview pane. They are separate because the preview launcher injects `PORT`, which would otherwise put the API on Vite's port.
- Node 22.23 was installed with winget. If `node` isn't found in a fresh shell, refresh PATH: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`.

## 3. Lessons learned (avoid these traps)

1. **Never edit docs with PowerShell `Get-Content`/`Set-Content`.** Windows PowerShell 5.1 reads UTF-8 as ANSI and garbles `§`, `—`, `→`. Use the Edit tool, or `node -e` for scripted changes (e.g. checking a task off).
2. **Prisma refuses destructive commands from AI agents** (`db push --force-reset`, `migrate reset`). Don't try to override it. Tests already use a fresh temp SQLite file per run plus `prisma migrate deploy` (see `apps/server/vitest.config.ts`, `test/globalSetup.ts`). For schema changes, use `npx prisma migrate dev --name <name>` inside `apps/server`; it is non-destructive on additive changes.
3. **The first `npm install -w <new workspace> pkg` may not save `dependencies`.** Check `package.json` afterwards and repeat the install if they're missing.
4. **Keep exactly one Vite version** (6.x). Vitest can pull Vite 7 into the root and break web typecheck. The fix was adding `vite@^6` as a root devDependency. Check with `npm ls vite`.
5. **React StrictMode double-mounts effects in dev.** `useRaceSession` defers `race:leave` with `setTimeout(0)` and cancels it on remount (`pendingLeave` ref). Keep that pattern for any socket hook that joins/leaves, or a dev reload will DNF you.
6. **Run Prettier before lint:** `npx prettier --write . --log-level warn`, then the standard checks. Prettier is part of "done".
7. Typing in tests: use `@testing-library/user-event`. The input relies on a native `beforeinput` listener, which user-event triggers correctly.

## 4. Patterns already in place (reuse them)

### Server (`apps/server/src`)
- `deps.ts` – `Deps { config, prisma, passages }` is passed to every route factory (`xxxRouter(deps)`).
- `app.ts` – `createApp(deps)` returns the Express app with `app.liveStats.source` (late-bound to the RaceManager for `/api/stats/live`). Mount new routers inside the `api` router **after** `identityMiddleware`. `req.identity` is always set.
- `http/errors.ts` – throw `new HttpError(status, code, message, fields?)` or `notFound()`. Zod errors become 400 VALIDATION with `fields` automatically.
- `http/cookies.ts` – `setGuestCookie` / `setSessionCookie` / clear helpers (use them in T26).
- `auth/identity.ts` – `resolveIdentity` (cookies → Identity). **`resolveSessionUser` is a stub returning null; T26 replaces it.** `identityKey()` = `u:<id>` / `g:<id>` = the human racerId.
- `realtime/io.ts` – `createRealtime(server, deps)` returns `{ io, manager }` (this replaced ARCH's `createIo`). The emitter sends to a socket id with `io.to(socketId).emit`.
- `realtime/handlers.ts` – register events with `socket.on('event', wrap(schemas['event'], (p) => ...))`. `wrap` validates with zod and turns `GameError` into `{ok:false,error}`. Add every payload schema to `realtime/schemas.ts`.
- `race/Race.ts` – the state machine (no Socket.IO). Main API: `addHuman`, `addBot(baseWpm)`, `removeRacer`, `replaceBotWith`, `leave`, `markDisconnected`, `startCountdown`, `handleProgress`, `handleFinish`, `snapshot(racerId|null)`, `broadcastState`, `finish`, `dispose`. Private-room part 1: `creatorKey`, `queued`, `idleTimer`, `hostRacerId()`, `addSpectator(socketId, queuedIdentity?)`, `removeSpectator`, `rematch(passage)`. The 30 s disconnect grace is checked in `tick()`.
- `race/RaceManager.ts` – registry plus matchmaking: `joinPublic`, `progress`, `finish`, `leave`, `disconnect` (5 s lobby grace via timeout), `resync`, `stats`, `deleteRace`, `raceOf(identityKey)`. Maps: `racesByChannel`, `racerIndex` (identityKey→channel), `socketIndex` (socketId→channel).
- `race/persist.ts` – `saveRaceResults(prisma, race)`, called from `onFinished`.
- Tests: `test/helpers.ts` has `makeDeps(env)`, `createTestServer(env)` (real HTTP + sockets on a random port; `srv.newGuest()`, `srv.manager`), `connectClient(url, cookie)`, `emitAck(socket, event, payload)`, `cookieHeader()`. Race unit tests use `vi.useFakeTimers({ now })` and a recording emitter (see `Race.test.ts`, `RaceManager.test.ts`).

### Web (`apps/web/src`)
- `lib/api.ts` – `apiGet/apiPost/apiPatch`, which throw `ApiError {status, code, message, fields}`.
- `lib/socket.ts` – `getSocket()` singleton; `setSocketForTests(fake)`.
- `lib/clock.ts` – `serverNow()`, `toLocalTime(serverMs)`.
- `lib/raceStorage.ts` – sessionStorage for the current race and the engine snapshot.
- `lib/typingAnalysis.ts` – typing report maths.
- `context/IdentityContext.tsx` – `useIdentity()` gives `identity`, `socketStatus`, `refresh`, `setSushi`, `reconnectSocket` (**call `reconnectSocket()` after login/logout/signup in T27**).
- `context/PrefsContext.tsx` – `usePrefs()` and `useTheme()` (the latter doesn't need the provider).
- `hooks/useRaceSession.ts` – currently only `{ kind: 'public' }`. **T25 adds `{ kind: 'room', code, spectator }` and `{ kind: 'spectate' }`**: switch the join call (`room:join` / `race:spectate` instead of `queue:join`) and allow resume for PRIVATE too (`joinOrResume` currently only resumes `mode === 'PUBLIC'`). Expose `start/rematch/addBot/removeBot` per ARCH §15.3.
- `routes/RacePage.tsx` – layout to copy for `RoomPage` (status line, Track, TypingPanel, RaceResults, leave dialog, REPLACED toast, confetti).
- UI kit in `components/ui` (Button + `buttonClasses()` for links, Card, Badge/PlaceBadge, Dialog, Tabs, Toast/useToast, StatTile, TextField, Spinner).
- Tests: `test/utils.tsx` has `renderWithProviders`, `renderRoutes`, `mockFetch({ 'GET /api/x': body | fn })`, `TEST_GUEST`. `test/fakeSocket.ts` has `createFakeSocket()` with `respond(event, fn)` and `serverEmit(event, payload)`. `test/fixtures.ts` has `makeRacer`.

## 5. T24 – what is left

Already done (part 1): `race/roomCode.ts` (`generateRoomCode(taken)`), and in `Race`: `creatorKey`, `queued`, `idleTimer`, `hostRacerId()`, `addSpectator`, `removeSpectator`, `rematch(passage)`.

To do, all in `RaceManager.ts` + `realtime/handlers.ts` + `realtime/schemas.ts` + tests. If `RaceManager.ts` goes past ~300 lines, move the room methods to `race/rooms.ts`.
1. `roomsByCode = new Map<string, Race>()`.
2. `createRoom(identity)` → new PRIVATE `Race` (same options as `createPublic`, plus `roomCode: generateRoomCode(c => roomsByCode.has(c))`, and `onFinished` persists **without** deleting the room). Set `race.creatorKey = humanRacerId(identity)` and register the room. Return `{ code }`. The creator becomes a racer only when they `room:join`.
3. `joinRoom(identity, socketId, code, spectator?)`: unknown code → `GameError('ROOM_NOT_FOUND', 'Room not found.')`. If the identity is already a racer here → reattach (reuse the private `reattach`). If `spectator` → `race.addSpectator(socketId)`. Else if (WAITING, or COUNTDOWN with `goAt - now > LATE_JOIN_CUTOFF_MS`) and there is room → leave any other race first, `addHuman`, then set `racerIndex`. Else if full → `ROOM_FULL`. Else (RACING/FINISHED) → `addSpectator(socketId, identity)` (queued for the next round). Always set `socketIndex` and return the snapshot (`snapshot(null)` for spectators).
4. Host-only actions (`NOT_HOST` unless `race.hostRacerId() === humanRacerId(identity)`):
   - `addBot` (WAITING, else `BAD_STATE`; at 10 → `ROOM_FULL`; `race.addBot(); race.broadcastState()`)
   - `removeBot(racerId)` (must be a bot in this room)
   - `start` (WAITING and ≥ `PRIVATE_MIN_TO_START` racers, else `BAD_STATE` "Need at least 2 racers"; then `race.startCountdown()`)
   - `rematch` (`race.rematch(toDTO(passages.random()))`, then for each promoted entry set `racerIndex`)
5. `spectatePublic(socketId)`: newest PUBLIC race in COUNTDOWN/RACING → `addSpectator`, set `socketIndex`, return `snapshot(null)`. None → `GameError('NO_RACES', 'No races running right now.')`.
6. `leave()` / `disconnect()`: if the socket is a spectator of the race (`race.spectators.has(socketId)`), call `removeSpectator`. After any join/leave/disconnect/resync in a PRIVATE room, run `checkIdle(race)`: if no connected humans and no spectators, start `race.idleTimer = setTimeout(() => closeRoom(race), PRIVATE_IDLE_CLOSE_MS)`; otherwise clear it.
7. `closeRoom`: emit `race:error { code: 'ROOM_CLOSED', message: 'This room closed after 30 minutes of inactivity.' }` to every racer/spectator socket, then `deleteRace` and remove it from `roomsByCode`.
8. Handlers + zod schemas for `room:create`, `room:join` (`code` must pass `isValidRoomCode` after `normalizeRoomCode`), `room:addBot`, `room:removeBot`, `room:start`, `room:rematch`, `race:spectate`.
9. Tests listed in TASKS.md T24 (use fake timers for the 30-minute idle close).

## 6. Known rough edges (not bugs in the spec sense, but worth knowing)

- When a public race has one human and that human finishes, the race ends at once and unfinished bots become DNF. This is per PRD §7, so leave it unless the owner asks.
- `/api/stats/live` copy reads "1 racers online" (no pluralisation). Fix it if you touch `HomePage`.
- If `/api/me` fails (API down), `/race` sits on "Finding a table…" because the socket never connects. A friendly error would be nice (T31/T32 polish).
- `npm audit` reports advisories in Vitest 3's own dependencies. They only affect the test tool, not the app. Leave them.
- In `HomePage`, the "Race friends" and "Sign up" buttons are disabled placeholders. T25 enables "Race friends" and T27/T29 the account parts.

## 7. Doc deviations already made (code is right)

- `ErrorCode` includes `ROOM_CLOSED` (ARCH §5.2 updated).
- Test DB setup (ARCH §16.2 updated): temp file per run, never a destructive reset.
- `createIo` → `createRealtime` returning `{ io, manager }`. `createApp` returns `app.liveStats`.
- DESIGN §4.12 / TASKS T22a: typing report.
- `Race` has no `lastSeq`/`suspicion`/`resumeFrom` fields (no anti-cheat).

## 8. Prompt to give the next model (one task per session)

> You are the developer for Sushi Racer. Follow CLAUDE.md. Read docs/HANDOFF.md first (only sections 3–5 and anything relevant to your task). Open docs/TASKS.md and implement ONLY the next unchecked task (T24 is partially done; HANDOFF §5 lists exactly what is left). Read only the doc sections that task references. Don't change the architecture or design; if a spec seems wrong or is missing something, stop and tell me instead of improvising. When finished: run the task's verification commands and fix any failures, check the task off in TASKS.md, commit, and give me a 3-line summary.
