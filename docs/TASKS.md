# Sushi Racer – Implementation Tasks

How to use (see CLAUDE.md): do **only** the first task whose heading starts with `[ ]`. Read only the doc sections it references. Run its verification commands. Change its heading to `[x]`, commit as `<TaskID>: <title>`, stop and report.

Conventions for every task:
- "Standard checks" = `npm run lint && npm run typecheck && npm test` from the repo root. All must pass (zero lint errors).
- "Build check" = `npm run build`.
- References like `ARCH §6` mean `docs/ARCHITECTURE.md` section 6; `DESIGN §5` → `docs/DESIGN.md`; `PRD §6` → `docs/PRD.md`.
- Never change docs except to check off a task. If a spec seems wrong, contradictory or missing something you need, **stop and tell the user** (what, where, your suggested fix) instead of improvising. Don't check the task off in that case.
- Use exact names (files, events, constants) from the docs.
- There is **no anti-cheat** in this project (PRD §3.1). Don't add paste blocking, result validation or bot detection.

Milestones: M1 scaffolding (T01–T10) · M2 playable single player (T11–T15) · M3 multiplayer (T16–T25) · M4 accounts & stats (T26–T29) · M5 polish & ship (T30–T33).

---

## [x] T01 – Monorepo scaffold and tooling
**Goal:** Empty but working npm-workspaces monorepo with lint, format, typecheck and test running.
**Files:** `package.json`, `.nvmrc`, `.gitignore`, `.prettierrc.json`, `.prettierignore` (dist, node_modules, coverage, `apps/server/prisma/migrations`, `docs`), `eslint.config.js`, `tsconfig.base.json`, `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/src/index.ts`, `packages/shared/src/index.test.ts`.
**Requirements:**
- Root `package.json` exactly as ARCH §3.1. The `dev`, `build`, `start` and `db:*` scripts reference workspaces that don't exist yet and may fail until T05/T09/T10; every other script must work.
- `tsconfig.base.json` and `eslint.config.js` per ARCH §3.2. `.gitignore` per the ARCH §3 tree comment.
- `@sushi/shared` package: `"type":"module"`, `"main":"./src/index.ts"`, `"types":"./src/index.ts"`, `"exports":{".":"./src/index.ts"}`, scripts `test`/`typecheck` per ARCH §3.1, devDeps `vitest`, `typescript`.
- `index.ts` exports `export const APP_NAME = 'Sushi Racer';` and the test asserts it.
- Root devDeps: the ARCH §2 "Lint/format" row + `typescript`, `concurrently`, `vitest`, `@types/node`.
- Run `git init -b main` if `.git` is missing, before committing.
**Verify:** `npm install` succeeds; `npm run lint`, `npm run typecheck`, `npm test` pass; `npx prettier --check .` passes.
**Depends on:** –

## [x] T02 – Shared constants, types and event maps
**Goal:** All shared domain constants and TypeScript contracts exist.
**Files:** `packages/shared/src/constants.ts`, `types.ts`, `events.ts`, `index.ts` (re-export all), `packages/shared/src/constants.test.ts`.
**Requirements:** Copy ARCH §5.1 constants, §5.2 types and §10 event interfaces exactly (including `ProgressPayload`, `FinishPayload`, `Ack`). Test: `SUSHI_KINDS.length === 8`, every kind has a `SUSHI_NAMES` entry, `ROOM_CODE_ALPHABET` contains none of `I`, `L`, `O`, `0`, `1`, `PLATE_RIMS.length === PRIVATE_MAX_RACERS`.
**Verify:** Standard checks.
**Depends on:** T01

## [x] T03 – Typing engine
**Goal:** Pure engine implementing the input model.
**Files:** `packages/shared/src/engine.ts`, `packages/shared/src/engine.test.ts`, `index.ts`.
**Requirements:** ARCH §6 API and `reduce` rules; PRD §6. Table-driven tests must cover at least: segment splitting (`"Call me Ishmael."` → `["Call ","me ","Ishmael."]`); correct word commits on its trailing space; last word finishes without a space; wrong char → `error-start`, next wrong char → `error`; progressChars stops at the first error; error cap of 10 extra chars → `blocked`, still counted as a keystroke; backspacing out of an error makes the input error-free again; backspace at empty input is a no-op and isn't counted; clearWord; accuracy counters (text `"Call me Ishmael."`, keys `C`,`x`,Backspace,`a`,`l`,`l`,space → totalKeystrokes 6, correctKeystrokes 5, committed 5); a finished state ignores further actions; `segmentBoundaries("Call me Ishmael.")` = `[0,5,8,16]`; `restoreEngine` copies counters and starts with empty input.
**Verify:** Standard checks; `npm test -w @sushi/shared` shows ≥ 15 engine tests passing.
**Depends on:** T02

## [x] T04 – Stats formulas, RNG and validators
**Goal:** Shared math used by client and server.
**Files:** `packages/shared/src/stats.ts`, `stats.test.ts`, `rng.ts`, `rng.test.ts`, `validation.ts`, `validation.test.ts`, `index.ts`.
**Requirements:** `stats.ts` per ARCH §6 (last paragraph) and PRD §5: `wpm`, `accuracy`, `progressPct`, `timeLimitMs`, `points`, `round2`, `sortRacersForResults` (PRD §5.4). `rng.ts`: `mulberry32(seed): Rng` with `next(): number` in [0,1), `uniform(min,max)`, `int(min,maxExclusive)`, `pick<T>(arr)`. `validation.ts`: `isValidUsername(s)` (USERNAME_RE + not reserved + not starting with "guest", case-insensitive), `isValidPassword(s)`, `isValidRoomCode(s)`, `normalizeRoomCode(s)` (uppercase, strip chars not in the alphabet, max 6), `isSushiKind(s)`.
Tests: `wpm(250, 60000) === 50`; `wpm(10, 0) === 0`; `accuracy(0,0) === 100`; `timeLimitMs(50) === 60000`, `timeLimitMs(300) === 150000`, `timeLimitMs(1000) === 240000`; same seed → same sequence; sort order for a mix of finished, racing and DNF racers.
**Verify:** Standard checks.
**Depends on:** T02

## [x] T05 – Web app scaffold with Tailwind, fonts, tokens and router
**Goal:** `apps/web` builds and renders placeholder pages with the design tokens.
**Files:** `apps/web/package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `public/favicon.svg` (temporary: a 64×48 rounded rect filled `#FF7A59`; replaced in T07), `src/main.tsx`, `src/router.tsx`, `src/styles/tokens.css`, `src/styles/index.css`, `src/test/setup.ts`, `src/routes/*.tsx` (the 9 pages of ARCH §15.1 as placeholders, each with an `<h1>`), `src/components/layout/AppShell.tsx`, `src/App.test.tsx`.
**Requirements:**
- Deps per ARCH §2 (web, styling, fonts, testing libs). `vite.config.ts`: plugins `react()`, `tailwindcss()`; `server: { port: 5173, proxy: { '/api': 'http://localhost:3000', '/socket.io': { target: 'http://localhost:3000', ws: true } } }`; `test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'] }` (add `/// <reference types="vitest/config" />`).
- `tokens.css` + `index.css` exactly per ARCH §3.3, with all DESIGN §2.1 colours (light on `:root`, dark on `.dark`) and DESIGN §2.3 shadows. Base styles: `body` uses `bg-bg text-text font-sans antialiased`; `:focus-visible` ring per DESIGN §2.3.
- `main.tsx` imports `@fontsource/fredoka/600.css`, `/700.css`, `@fontsource/inter/400.css`, `/500.css`, `/600.css`, `/700.css`, `@fontsource/jetbrains-mono/400.css`, `/500.css`.
- Router per ARCH §15.1, wrapped in `AppShell` (for now: plain header with text links to Home/Practice/Leaderboard, `<main id="content">`, footer text from DESIGN §3).
- Test: render the `/` route via `createMemoryRouter` and assert the h1 exists.
**Verify:** Standard checks; `npm run build -w @sushi/web` succeeds; `npm run dev -w @sushi/web` → http://localhost:5173 shows the home placeholder in Inter on the rice-paper background, and the Network tab shows no external hosts.
**Depends on:** T01

## [x] T06 – UI kit, header, footer and theme
**Goal:** Reusable UI components and the real header with a theme toggle.
**Files:** `apps/web/src/components/ui/{Button,Card,TextField,Badge,Toast,StatTile,Dialog,Tabs,Spinner}.tsx`, `components/layout/{Header,Footer,SkipLink,AppShell}.tsx`, `context/PrefsContext.tsx`, `components/ui/ui.test.tsx`.
**Requirements:** DESIGN §3 table exactly (variants, sizes, states). `Toast`: `ToastProvider` + `useToast().show(message)`. `Dialog`: native `<dialog>` with `showModal()`; Esc closes; focus returns to the opener. `Tabs`: `role="tablist"`, arrow-key navigation. `PrefsContext`: theme `'light'|'dark'` (initial value from `localStorage["sr.theme"]`, else `prefers-color-scheme`), toggles `.dark` on `<html>`; `reduceMotion` boolean from `localStorage["sr.reduceMotion"]`, toggles `.reduce-motion` on `<html>`. Header per DESIGN §3; the auth area shows disabled "Log in"/"Sign up" buttons for now (identity arrives in T11). Add the reduced-motion CSS of DESIGN §9 to `index.css`, targeting both `@media (prefers-reduced-motion: reduce)` and `.reduce-motion`.
Tests: a disabled Button can't be clicked; the theme toggle adds `.dark`; Tabs arrow keys move the selection.
**Verify:** Standard checks; build check. Manual: toggle the theme in dev; Tab shows focus rings.
**Depends on:** T05

## [x] T07 – Sushi SVG characters and logo
**Goal:** All 8 sushi pieces, logo, favicon and picker.
**Files:** `apps/web/src/components/sushi/{Sushi,LogoIcon,SushiPicker}.tsx`, `apps/web/public/favicon.svg`, `apps/web/src/routes/DevSushiPage.tsx` (route `/dev/sushi`, registered only when `import.meta.env.DEV`), `components/sushi/Sushi.test.tsx`; the Header uses `LogoIcon` + wordmark.
**Requirements:** DESIGN §7 shapes, coordinates and colours exactly; DESIGN §1.1 logo; plate `rim` prop; `face` prop; `plateInner` from the theme (dark: `#E9E4DA`). `SushiPicker` per DESIGN §4.8 (radiogroup, arrow keys). The dev page shows all kinds at 56 px and 128 px on light and dark cards, plus all 10 rim colours.
Tests: each kind renders an `svg` whose `aria-label` is its display name; `face={false}` renders no `circle` with `r="2"`.
**Verify:** Standard checks; build check. Manual: `/dev/sushi` shows 8 distinct, recognisable pieces.
**Depends on:** T06

## [x] T08 – Passage text and typing input
**Goal:** The typing UI wired to the shared engine, usable in isolation.
**Files:** `apps/web/src/components/race/{PassageText,TypingInput,TypingPanel}.tsx`, `hooks/useTypingEngine.ts`, `lib/format.ts`, tests `PassageText.test.tsx`, `TypingInput.test.tsx`, `format.test.ts`; temporary demo at the bottom of `/dev/sushi`: a TypingPanel with the `test-short` text from `docs/passages.json` hard-coded.
**Requirements:**
- `PassageText` per DESIGN §5 (classes, caret, auto-scroll, error middle-dot for spaces, current-word underline, before-GO opacity via a `locked` prop).
- `TypingInput` per ARCH §9.1 (native `beforeinput`, multi-character inserts split into single inserts, keydown backspace handling, caret forced to the end, error styling + shake from DESIGN §5, Caps Lock warning PRD E23, `readOnly` when `locked`).
- `useTypingEngine(text, { initial?: EngineState, locked: boolean, perfGo: number | null })` returns `{ state, dispatch, progressChars, hasError, finishedAtMs, reset(text) }`, where `finishedAtMs = performance.now() - perfGo` captured on the finishing keystroke.
- `TypingPanel` composes text + input + the live stats line `{wpm} WPM · {acc}% accuracy · {pct}%` (DESIGN §4.4).
- `format.ts`: `formatDuration(ms)` → `"m:ss"`; `ordinal(n)` → 1st/2nd/3rd/4th/11th/12th/13th/21st/22nd; `formatWpm(n)` → integer string; `formatAcc(n)` → `"97.3%"`.
Tests: typing "Fresh " with user-event marks 6 chars correct; typing a wrong char adds the error class and sets `aria-invalid="true"` on the input; pasting "Fre" types three characters; the ordinal table.
**Verify:** Standard checks; build check. Manual: the demo on `/dev/sushi` types smoothly, the caret moves, and errors block progress.
**Depends on:** T03, T04, T07

## [x] T09 – Server scaffold
**Goal:** Express server with a health endpoint, error handling and static SPA serving; `npm run dev` runs web + server together.
**Files:** `apps/server/package.json`, `tsconfig.json`, `tsup.config.ts`, `vitest.config.ts`, `.env.example`, `.env` (copy of the example; gitignored), `src/index.ts`, `src/config.ts`, `src/logger.ts`, `src/app.ts`, `src/http/errors.ts`, `src/http/requireJson.ts`, `src/http/routes/health.ts`, `src/app.test.ts`.
**Requirements:** ARCH §3 server tree (only these files now); ARCH §3.1 scripts (except the Prisma ones, which come in T10); ARCH §4 config (zod, all vars incl. overrides); ARCH §8.1 error shape + `HttpError(status, code, message, fields?)`; ARCH §8.3 static/SPA + helmet config; A1 health (`version` read from package.json). `index.ts` listens on `HOST:PORT`, logs `Sushi Racer listening on http://<HOST>:<PORT>`, and shuts down gracefully on SIGINT/SIGTERM (close the http server, exit 0).
Tests (supertest): `GET /api/health` → 200 `{ok:true}`; `GET /api/nope` → 404 with the error shape; `POST /api/health` with `text/plain` → 415.
**Verify:** Standard checks; `npm run build` (root: builds web and server); `npm run dev` → `http://localhost:5173/api/health` returns JSON through the proxy; with `NODE_ENV=production` in `apps/server/.env`, `npm start` serves the built SPA at `http://localhost:3000/`, and the deep link `/leaderboard` returns the SPA (set `.env` back to `development` afterwards).
**Depends on:** T05

## [x] T10 – Database: Prisma schema, migration and passage seed
**Goal:** SQLite DB with the full schema and seeded passages.
**Files:** `apps/server/prisma/schema.prisma`, `prisma/migrations/*` (generated), `prisma/passages.json` (exact copy of `docs/passages.json`), `src/db.ts`, `src/scripts/seed.ts`, `src/passages/passageService.ts`, `src/passages/passageService.test.ts`, `test/globalSetup.ts`, `test/setup.ts`, updates to `vitest.config.ts` and the `package.json` scripts (`db:migrate`, `db:deploy`, `db:seed`, `postinstall`, `build`), `src/index.ts` (load passages at boot).
**Requirements:** ARCH §7 schema verbatim, the seed rules and the WAL pragma; ARCH §16.2 test DB setup (fresh temp SQLite file per run + `prisma migrate deploy`; never a destructive reset). Create the first migration with `npx prisma migrate dev --name init` (run inside `apps/server`). `passageService`: `loadAll()` caches active passages plus the `SR_FIXED_PASSAGE_ID` passage even if inactive; `random(excludeIds: string[])`; `getById(id)`; `toDTO(p)`.
Tests: seeding twice gives the same count (33 active + 1 inactive = 34); `random()` never returns an inactive passage; `random(<all active ids but one>)` returns that one; with every id excluded it still returns an active passage.
**Verify:** Standard checks; `npm run db:deploy` creates `apps/server/prisma/sushi.db` and logs `Seeded 34 passages`; build check.
**Depends on:** T09

## [x] T11 – Guest identity end to end
**Goal:** Every visitor gets a guest identity, and the web app knows who you are.
**Files:** `apps/server/src/auth/{guests,identity}.ts`, `src/http/identityMiddleware.ts`, `src/http/routes/me.ts`, test `src/http/routes/me.test.ts`; web `src/lib/api.ts`, `src/context/IdentityContext.tsx`, Header update (guest chip + menu item "Choose sushi" opening a Dialog with `SushiPicker` → `PATCH /api/me`), `main.tsx` providers in the order of ARCH §15.1.
**Requirements:** ARCH §14.1 steps 2–3 (the session lookup of step 1 arrives in T26; for now add a function `resolveSessionUser` that returns `null`), A2, A3, cookies per §14.3. `api.ts`: `apiGet<T>(path)`, `apiPost<T>(path, body)`, `apiPatch<T>(path, body)`, always `credentials: 'same-origin'` and JSON headers; non-2xx throws `ApiError {status, code, message, fields}` parsed from the error shape.
Tests: the first `GET /api/me` sets `sr_guest` and returns a guest whose name matches `/^Guest [A-Za-z]+ \d{3}$/`; a second call with the cookie returns the same id; `PATCH /api/me {sushi:'tamago'}` persists; an invalid sushi → 400 VALIDATION.
**Verify:** Standard checks; build check. Manual: the dev header shows a "Guest … 123" chip; the chosen sushi survives a reload.
**Depends on:** T07, T10

## [x] T12 – Random passage API
**Goal:** Clients can fetch a random passage or a specific one.
**Files:** `apps/server/src/http/routes/passages.ts`, test `passages.test.ts`.
**Requirements:** ARCH A7 and its details bullet (`exclude` max 10 ids, `id` param, `SR_FIXED_PASSAGE_ID` override).
Tests: the response has `passage.text`, `title`, `author`, `year`; `?id=austen-pride-1` returns that passage; `?id=unknown` → 404 NOT_FOUND; `?id=test-short` → 404 when `SR_FIXED_PASSAGE_ID` is unset; `exclude` is honoured.
**Verify:** Standard checks.
**Depends on:** T11

## [x] T13 – Track, lanes, chef's counter and countdown overlay
**Goal:** The conveyor-belt race visuals as presentational components.
**Files:** `apps/web/src/components/race/{Track,Lane,ChefCounter,CountdownOverlay,RaceStatusDetails}.tsx`, `hooks/useCountdown.ts`, `hooks/useMediaQuery.ts`, tests `Track.test.tsx`, `CountdownOverlay.test.tsx`; a demo section on `/dev/sushi` with sliders for 3 lanes' progress and a "Start countdown" button.
**Requirements:** DESIGN §6.1–6.6 exactly: lane grid columns (DESIGN §4.4), belt slat speed per race status, sushi translateX formula using the belt width measured with `ResizeObserver`, the sushi states table, the place badge, the own-lane highlight + marker, empty-slot lanes, the WPM column. Props: `Track({ racers: RacerDTO[], you: string | null, status: RaceStatus, passageLength: number, maxRacers: number, showEmptySlots: boolean, ownProgressChars?: number })`. `CountdownOverlay({ msLeft, onDone })` per DESIGN §4.3/§6.6, with an assertive live region. `useCountdown(targetLocalMs)` returns msLeft, updated by requestAnimationFrame. `RaceStatusDetails` per DESIGN §9.
Tests: a racer at 50 % has a `translateX` of half of (beltWidth − 56) with a mocked width; bots get the BOT badge; the countdown shows "3" at 2500 ms left and "Go!" at 0.
**Verify:** Standard checks; build check. Manual: the demo matches the DESIGN wireframes in light and dark; the belt stops with reduced motion.
**Depends on:** T07

## [x] T14 – Playable practice mode (client-side)
**Goal:** A complete single-player practice race in the browser (not saved yet).
**Files:** `apps/web/src/hooks/usePracticeSession.ts`, `src/routes/PracticePage.tsx`, `components/race/ResultsSummary.tsx` (practice variant only for now), test `PracticePage.test.tsx` (mock `fetch`).
**Requirements:** PRD US-01 AC1–AC4; ARCH §15.4 (without the POST); DESIGN §4.6 layout: status line + 1-lane Track + TypingPanel + attribution. Countdown 3 s (`PRACTICE_COUNTDOWN_MS`); input focused at GO; elapsed timer; Esc → new passage (recent ids in `localStorage["sr.recentPassages"]`, max 5); results summary with WPM (`wpm(L, finishedAtMs)`), accuracy, time and points; buttons "Practice again" / "Retry this text" / "Race others" (link to `/race`).
Tests: with the mocked passage `"ab cd"`, after the countdown (fake timers) typing `ab cd` shows results with "Practice again".
**Verify:** Standard checks; build check. Manual: with `npm run dev`, `/practice` is playable start to finish.
**Depends on:** T08, T12, T13

## [x] T15 – Save practice results
**Goal:** Practice results are stored, and the page shows whether saving worked.
**Files:** `apps/server/src/http/routes/practice.ts` (+ test), web `usePracticeSession.ts`, `PracticePage.tsx`.
**Requirements:** ARCH A8 (body, zod limits, computation) + the ARCH §7 storage notes (Race + RaceResult rows, mode PRACTICE, guestId or userId). Response `FinishResultDTO`. The web page shows "Saved to your profile ✓" or "Couldn't save: {message}" (DESIGN §4.6).
Tests: a valid submission → 201 and both rows exist with the right wpm/accuracy; unknown passageId → 404; `durationMs: 0` → 400 VALIDATION; `correctKeystrokes > totalKeystrokes` → 400.
**Verify:** Standard checks; build check. Manual: after a practice race in dev the "Saved" line appears; `npx prisma studio` (in `apps/server`) shows the row.
**Depends on:** T14

## [x] T16 – Socket.IO server, auth handshake and clock sync
**Goal:** An authenticated realtime connection, with the clock offset known on the client.
**Files:** `apps/server/src/realtime/{io,handlers,schemas}.ts`, `src/race/errors.ts` (`GameError(code, message)`), `src/index.ts` (attach io), `test/helpers.ts` (`createTestServer()`, `connectClient(cookie)`), `src/realtime/handlers.test.ts`; web `src/lib/socket.ts`, `src/lib/clock.ts`, `IdentityContext.tsx` (connect the socket after identity loads; expose `socketStatus: 'connecting'|'connected'|'disconnected'`), `components/layout/ConnectionBanner.tsx` (DESIGN §4.11).
**Requirements:** ARCH §10 server options, auth middleware and handler wrapper; implement only `time:sync` for now (other events come later). ARCH §13.3 clock sync. Typed sockets using the `@sushi/shared` event maps on both sides.
Tests: connecting without a cookie fails with `NO_IDENTITY`; with a guest cookie it connects and the `time:sync` ack returns a `serverNow` within 1 s of `Date.now()`.
**Verify:** Standard checks; build check. Manual: with `LOG_LEVEL=debug`, the server logs the socket connection in dev.
**Depends on:** T11

## [x] T17 – Bot simulation
**Goal:** Deterministic, realistic bot progress.
**Files:** `apps/server/src/race/Bot.ts`, `Bot.test.ts`.
**Requirements:** ARCH §12.3 (the WPM formula as a pure function `botTargetWpm(base, rng)`) and §12.4.
Tests: with a fixed seed, `progressAt` never decreases, `progressAt(0) === 0` and `progressAt(finishMs) === L`; over 200 seeds the mean effective WPM for target 60 is between 50 and 62; `botTargetWpm(40, rng)` is always in [30, 46]; the clamp works at 20 and 130.
**Verify:** Standard checks.
**Depends on:** T04, T09

## [x] T18 – Race state machine (public flow)
**Goal:** A `Race` class implementing ARCH §11 for public races, testable without sockets.
**Files:** `apps/server/src/race/{Race,types}.ts`, `Race.test.ts`.
**Requirements:** ARCH §11 table (WAITING→COUNTDOWN→RACING→FINISHED, public parts); hooks for ARCH §12.1 steps 4–5 (`addHuman`, `addBot`, `removeRacer`, `replaceBotWith`); `handleProgress` per ARCH §9.2; `handleFinish` per ARCH §9.4 (places per PRD §5.4); DNF rules of PRD §7; `race:tick` every `TICK_MS`; per-recipient `race:state` snapshots through `RaceEmitter { toSocket(socketId, event, payload): void }`; end conditions; callbacks `onFinished(race)` (persistence in T19) and `onEmpty(race)`. Timings come from `config.timings`. `RacerState` in `race/types.ts` has: racerId, identity (or null for bots), isBot, displayName, sushi, slot, socketId (or null), connected, disconnectedAt, status, committed, progressChars, wpm, accuracy, durationMs, place, bot (or null).
Tests (fake timers, fake emitter): 1 human → at 8 s, 2 bots are added and the race is in COUNTDOWN; 5 humans → COUNTDOWN immediately; GO after 5 s; progress updates show up in ticks; a human finishing gets place 1, wpm = `wpm(L, server duration)`, and the race ends once all humans are done (unfinished bots → DNF); the time limit ends the race with DNFs; leaving during RACING → DNF; the last human leaving in WAITING calls `onEmpty`.
**Verify:** Standard checks.
**Depends on:** T03, T17

## [x] T19 – RaceManager, public matchmaking handlers and persistence
**Goal:** Real public races over Socket.IO, with results stored.
**Files:** `apps/server/src/race/{RaceManager,persist}.ts`, `RaceManager.test.ts`, `realtime/handlers.ts` (`queue:join`, `race:progress`, `race:finish`, `race:leave`, plus a basic `disconnect`: leave in WAITING/COUNTDOWN, mark disconnected in RACING; the full grace logic comes in T23), `realtime/schemas.ts`, `handlers.test.ts` (integration).
**Requirements:** ARCH §12.1 matchmaking, §11.1 persistence, §9.5, and the §10 rows for these events. RaceManager keeps `racesById`, `racesByChannel`, `racerIndex: Map<identityKey, channelId>` and `socketIndex: Map<socketId, channelId>`, and exposes `stats()` for A11.
Tests: two clients doing `queue:join` within the fill time land in the same race; a third client joining after that race is RACING gets a new race; full integration with `SR_COUNTDOWN_MS=200` and `SR_LOBBY_FILL_MS=200` set in the test env: one client joins, bots fill, the client sends progress and then `race:finish` → the ack has place ≥ 1, and after the race ends the DB has a Race row with 3 RaceResults.
**Verify:** Standard checks.
**Depends on:** T16, T18

## [x] T20 – Public race page (lobby, countdown, race)
**Goal:** A playable public multiplayer race in the browser.
**Files:** `apps/web/src/hooks/useRaceSession.ts`, `src/routes/RacePage.tsx`, test `useRaceSession.test.ts` (with a mock socket implementing `on`/`off`/`emit`).
**Requirements:** ARCH §15.3; DESIGN §4.2 (public lobby, incl. rotating tips and the fill countdown from `fillEndsAt`), §4.3, §4.4 (incl. the leave confirm dialog, the unfocused overlay, and the finished-self line); PRD US-02 AC1–AC5; write `sessionStorage["sr.currentRace"]` per ARCH §13.2 (resync comes in T23). After FINISHED, show a minimal results placeholder (racers with place + WPM, and a "Race again" button); the full design comes in T21.
Tests: on a `race:state` with status RACING and `you` set, the input becomes editable; progress is emitted at most every 100 ms; `race:finish` is emitted exactly once, with the engine's counters.
**Verify:** Standard checks; build check. Manual: two browser windows (one normal, one private) at `/race` join the same race and see each other's sushi move.
**Depends on:** T13, T15, T19

## [x] T21 – Results screens and finish celebration
**Goal:** The final results UI for races and practice.
**Files:** `apps/web/src/components/race/{ResultsSummary,ResultsTable}.tsx`, `components/race/confetti.ts`, `RacePage.tsx`, `PracticePage.tsx`, test `ResultsTable.test.tsx`.
**Requirements:** DESIGN §4.5 (layout, taglines from §1.3, DNF rows, "typing…" rows, focus on the primary button, Enter), §6.5 badge, §6.7 celebration (hops + confetti via the Web Animations API; none with reduced motion); PRD §5.4 order via `sortRacersForResults`; PRD §5.5 points. Polite live region: "You finished 2nd with 61 words per minute".
Tests: table order for a mix of finished, typing and DNF racers; bot accuracy shows "—"; DNF rows show the progress percentage.
**Verify:** Standard checks; build check. Manual: finishing a public race shows the celebration, and the results match the wireframe.
**Depends on:** T20

## [x] T22 – Home page and live stats
**Goal:** The real home page.
**Files:** `apps/server/src/http/routes/stats.ts` (+ test), `apps/web/src/routes/HomePage.tsx`, `components/race/HeroBelt.tsx`, test `HomePage.test.tsx`.
**Requirements:** DESIGN §4.1, all elements and states: hero; buttons; room-code field using `normalizeRoomCode`; the "Live now" card polling A11 every 10 s; the "Your stats" card in its guest variant for everyone (T28 adds the user variant). The "Race friends" button is rendered disabled with `title="Coming soon"` until T25 enables it.
Tests: the code field uppercases input and strips invalid chars; Join is enabled only at 6 chars; A11 returns numbers.
**Verify:** Standard checks; build check.
**Depends on:** T21

## [x] T22a – Typing report: speed heatmap and keyboard
**Goal:** After finishing (race or practice), show where you were slow and which keys you miss.
**Files:** `apps/web/src/lib/typingAnalysis.ts` (+ test), `hooks/useTypingEngine.ts` (recording), `components/race/TypingReport.tsx` (+ test), `components/race/TypingPanel.tsx`, `context/PrefsContext.tsx` (`useTheme`).
**Requirements:** DESIGN §4.12 exactly.
**Verify:** Standard checks; build check. Manual: finish a practice race with a deliberate typo and a pause; the paused word is red and the missed key shows a non-zero %.
**Depends on:** T22

## [x] T23 – Disconnects and reconnects
**Goal:** Flaky connections and page reloads don't lose a race.
**Files:** `apps/server/src/race/{Race,RaceManager}.ts`, `realtime/handlers.ts` (`race:resync`, full `disconnect`), tests in `Race.test.ts` and `handlers.test.ts`; web `useRaceSession.ts`, `lib/raceStorage.ts`, `ConnectionBanner.tsx` (toast "Reconnected").
**Requirements:** ARCH §13.1 and §13.2; PRD US-09, E9 and E11 (on `REPLACED`: toast "This race continued in another tab." and navigate home).
Tests: a disconnected racer in RACING is marked `connected=false` and becomes DNF after 30 s (fake timers); a resync before 30 s restores `connected=true` and returns `youCommitted`; a lobby disconnect removes the racer after 5 s; `raceStorage` save/load/clear round-trips.
**Verify:** Standard checks; build check. Manual: during a race, set DevTools Network to "Offline" for 5 s and then back online: the banner shows and hides, typing continues, and the race finishes normally. Reload mid-race: the race resumes at the same word.
**Depends on:** T20

## [x] T24 – Private rooms (server)
**Goal:** The room lifecycle on the server.
**Files:** `apps/server/src/race/{roomCode,Race,RaceManager}.ts`, `realtime/handlers.ts` (`room:create`, `room:join`, `room:addBot`, `room:removeBot`, `room:start`, `room:rematch`, `race:spectate`), tests.
**Requirements:** The ARCH §10 rows; the private transitions of ARCH §11, incl. rematch; ARCH §12.2 (host rules, idle close); spectators and `queued` promotion; PRD US-03, E15, E16.
Tests: create → two identities join → the creator is host; non-host `room:start` → NOT_HOST; starting with 1 racer → BAD_STATE; `addBot` works up to 10 racers, then ROOM_FULL; rematch creates a new `raceId` and keeps the room code; when the host leaves, the next human becomes host; an idle room is deleted after 30 min (fake timers); `race:spectate` returns NO_RACES when nothing is running.
**Verify:** Standard checks.
**Depends on:** T23

## [x] T25 – Private room page and invite
**Goal:** Race friends from the browser.
**Files:** `apps/web/src/routes/RoomPage.tsx`, `components/race/{InvitePanel,HostControls}.tsx`, `HomePage.tsx` (enable "Race friends": `room:create`, then navigate to `/r/<code>`), `useRaceSession.ts` (room kind), test `RoomPage.test.tsx`.
**Requirements:** DESIGN §4.7 (copying the invite link/code incl. the fallback, host controls, bot remove buttons, room-not-found and room-full states, the non-host waiting line); DESIGN §4.5 private result buttons ("Race again" for the host, "Waiting for host…" for others); PRD US-03 AC1–AC6.
Tests: the host sees Start and Add bot, a non-host doesn't; Start is disabled with 1 racer; ROOM_NOT_FOUND renders the not-found card.
**Verify:** Standard checks; build check. Manual: open a room in one window, join from another through the copied link, race, then rematch.
**Depends on:** T22, T24

## [x] T26 – Accounts (server)
**Goal:** Signup, login, logout, sessions, guest claim and admin password reset.
**Files:** `apps/server/src/auth/{password,sessions,claimGuest,identity}.ts`, `src/http/routes/auth.ts`, `src/http/rateLimit.ts`, `src/scripts/resetPassword.ts`, the `package.json` script `admin:reset-password`, tests `password.test.ts`, `auth.test.ts`.
**Requirements:** ARCH §14 (all of it); A4–A6, incl. the validation messages from PRD US-05 AC2 and the rate limits; replace the `resolveSessionUser` stub from T11.
Tests: the hash format is `scrypt$16384$8$1$…` and verify returns true/false correctly; signup → 201, cookie set, and `/api/me` returns the user; a duplicate username differing only in case → 409; reserved "Admin" → 400; a wrong password on login → 401 BAD_CREDENTIALS; the 11th failed login → 429; logout → 204, after which `/api/me` returns a new guest; the guest's practice results move to the user on signup (`claimedResults` count).
**Verify:** Standard checks. `npm run admin:reset-password -w @sushi/server -- <existingUser> newpass123` prints `Password reset for <existingUser>`; with an unknown name it prints `No user named <name>` and exits with code 1.
**Depends on:** T15

## [x] T27 – Login and signup pages
**Goal:** The account UI.
**Files:** `apps/web/src/routes/{LoginPage,SignupPage}.tsx`, `context/IdentityContext.tsx` (`login`, `signup`, `logout`, reconnecting the socket after each), the Header user chip and menu (DESIGN §3), test `SignupPage.test.tsx`.
**Requirements:** DESIGN §4.8, all states; PRD US-04 AC4 and US-05; the `?next=` redirect; logged-in users visiting these pages are redirected.
Tests: client-side validation messages; a server 409 shows "Username taken"; a successful signup navigates to `/`.
**Verify:** Standard checks; build check. Manual: sign up as a guest who has done a practice race, and the result moves to the new account (visible on the profile after T28).
**Depends on:** T25, T26

## [x] T28 – Profile
**Goal:** The profile API and page.
**Files:** `apps/server/src/stats/profile.ts`, `src/http/routes/users.ts` (+ tests); web `src/routes/ProfilePage.tsx`, `components/profile/{ProfileHeader,WpmChart,RecentRaces}.tsx`, `src/hooks/useApi.ts`, `HomePage.tsx` (the user variant of the "Your stats" card), test `WpmChart.test.tsx`.
**Requirements:** ARCH A9's exact stat definitions; DESIGN §4.9 (tiles, chart spec, recent races table, not-found state, edit-sushi dialog on your own profile using `PATCH /api/me`); PRD US-06.
Tests: stats for a fixture of mixed results (public, private, practice, DNF, bot rows) match hand-computed values; the chart draws hollow circles for practice points; an unknown user → 404.
**Verify:** Standard checks; build check.
**Depends on:** T27

## [x] T29 – Leaderboard
**Goal:** The leaderboard API and page.
**Files:** `apps/server/src/stats/leaderboard.ts`, `src/http/routes/leaderboard.ts` (+ tests); web `src/routes/LeaderboardPage.tsx` + test.
**Requirements:** ARCH A10's exact rules and the 30 s cache (export `clearLeaderboardCache()` for tests); DESIGN §4.10 (tabs stored in the URL query, medals, own-row highlight, sticky own row, skeleton, empty state); PRD US-07.
Tests: guests, DNF and PRACTICE results are excluded; the avg board requires 10 races; the week filter excludes an 8-day-old result; the `you` row is returned when the viewer is outside the top 50.
**Verify:** Standard checks; build check.
**Depends on:** T28

## [x] T30 – Mobile spectator mode and responsive pass
**Goal:** Phones can watch races, and layouts adapt to screen size.
**Files:** `apps/web/src/lib/device.ts`, `components/layout/SpectatorBanner.tsx`, `RacePage.tsx`, `RoomPage.tsx`, `PracticePage.tsx`, `HomePage.tsx`, `Header.tsx` (hamburger sheet), `Track`/`Lane` (narrow layout), test `device.test.ts`.
**Requirements:** DESIGN §8 (breakpoints, spectator detection and its override, per-page behaviour); PRD US-08; the server's `race:spectate` from T24 and `room:join {spectator:true}`.
Tests: `isSpectatorDevice` with a mocked `matchMedia`; the override on a physical keydown.
**Verify:** Standard checks; build check. Manual: in the Chrome DevTools device toolbar (iPhone 12), the home page shows "Watch a live race", and a room link shows the spectator view.
**Depends on:** T29

## [x] T31 – Accessibility and reduced-motion pass
**Goal:** Meet DESIGN §9.
**Files:** any web components needing fixes; `AppShell.tsx` (focus the h1 on route change), `Header.tsx` ("Reduce motion" toggle), `TypingPanel`/`PassageText` (hidden next-word description), `RaceStatusDetails` placement, test `a11y.test.tsx`.
**Requirements:** Every bullet of DESIGN §9; the DESIGN §2.1 contrast notes (no primary-coloured text on light backgrounds).
Tests: a route change focuses the h1; the countdown region has `aria-live="assertive"`; with `.reduce-motion` on `<html>`, the belt element carries the class that disables its animation; every `button` without visible text has an `aria-label` (query all buttons on the Header and Race pages).
**Verify:** Standard checks; build check. Manual: complete a public race using only the keyboard; with OS reduced motion enabled, there is no belt or confetti animation.
**Depends on:** T30

## [x] T32 – On-prem packaging, README, Docker and backups
**Goal:** Anyone can install and run Sushi Racer offline.
**Files:** `README.md`, `Dockerfile`, `docker-entrypoint.sh`, `docker-compose.yml`, `.dockerignore`, `apps/server/prisma/schema.prisma` (binaryTargets), `apps/server/src/scripts/backup.ts`, the `package.json` script `db:backup`.
**Requirements:** ARCH §17, every subsection. README sections: What it is · Requirements (Node 22.12+) · Quick start (dev) · Run on a LAN (production) · Firewall · Auto-start (Windows Task Scheduler steps; a Linux systemd unit example with `WorkingDirectory`, `ExecStart=/usr/bin/npm start`, `Restart=always`) · Offline install options (§17.2, §17.3) · Admin tasks (reset a password, back up, add passages by editing `prisma/passages.json` and running `npm run db:seed`) · Troubleshooting (port in use, Prisma engine mismatch, cookies over HTTP).
**Verify:** Standard checks; build check; `npm run db:backup -w @sushi/server` creates a file in `apps/server/backups/`; if Docker is available, `docker compose up --build` serves http://localhost:3000 (if Docker isn't installed, say so in the report).
**Depends on:** T31

## [ ] T33 – End-to-end race test
**Goal:** One Playwright test proving a full two-player private race works.
**Files:** `playwright.config.ts`, `e2e/race.spec.ts`, root devDep `@playwright/test`, `.gitignore` (`e2e.db`, `test-results`, `playwright-report`).
**Requirements:** ARCH §16.4 exactly. Use `getByRole` selectors (buttons "Race friends" and "Start race"; the textbox "Type the passage here"). Read the room code from the URL (`/r/XXXXXX`).
**Verify:** `npx playwright install chromium` (one time; needs internet), then `npm run e2e` passes; standard checks.
**Depends on:** T32

## [x] T34 – Speed-over-time graph and gliding caret
**Goal:** Show typing speed across the race in the results, and move the cursor smoothly.
**Files:** `apps/web/src/components/race/{SpeedGraph,PassageText,TypingPanel}.tsx`, `lib/typingAnalysis.ts`, `lib/chart.ts`, `components/profile/WpmChart.tsx`, tests.
**Requirements:** DESIGN §4.12 (speed over time) and §5 (caret).
**Verify:** Standard checks; build check. Manual: finish a practice race with a pause; the graph dips there, and the cursor glides between characters.
**Depends on:** T31
