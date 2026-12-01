# Phase 0 – Infrastructure (P01–P08)

Do these before F01. They make the later tasks smaller and safer.

## Before you start

- **These tasks change no behaviour** (P07 adds one page). Players must notice nothing.
- For P04–P08, the existing tests and the end-to-end tests are the contract: they must pass
  **without editing their assertions**. You may change imports and test set-up where a task says
  so. If an assertion would have to change, you have changed behaviour: stop and report.
- Move code first, then improve it. Do not rewrite logic while moving it.

## [x] P01 – One check command and a line limit

**Goal:** One command runs every check; oversized files fail it.

**Files:** root `package.json`, `eslint.config.js`, `apps/web/src/hooks/useRaceSession.ts`,
`README.md` (command table).

- Add scripts:
  `"check": "prettier --check . && eslint . --max-warnings 0 && npm run typecheck && npm test"`
  and `"check:fix": "prettier --write . --log-level warn && npm run check"`.
- Fix the one lint warning (an unused `eslint-disable` comment near the end of
  `useRaceSession.ts`).
- ESLint rule for `apps/*/src/**` and `packages/*/src/**`, excluding `*.test.ts(x)`:
  `'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }]`.
- `apps/server/src/race/Race.ts` is over the limit until P05: add a config block that turns the
  rule off for that one file, with the comment `// removed in P05`. Report any other file the
  rule flags; do not silence it.

**Verify:** `npm run check` passes. Temporarily lowering `max` to 100 makes it fail; restore it.
**Depends on:** –

## [x] P02 – End-to-end safety net

**Goal:** Browser tests for the three ways to play, runnable without downloading a browser.

**Files:** `playwright.config.ts`, new `playwright.edge.config.ts`, new `e2e/helpers.ts`,
`e2e/race.spec.ts`, new `e2e/practice.spec.ts`, new `e2e/public.spec.ts`, root `package.json`,
`README.md`.

- `playwright.edge.config.ts` imports the base config and replaces `projects` with
  `[{ name: 'chromium', use: { channel: 'msedge' } }]` (uses the installed Edge).
  Script `"e2e:edge": "playwright test -c playwright.edge.config.ts"`.
- Add `SR_LOBBY_FILL_MS: '1000'` to the web server environment.
- Move the passage text and `typePassage` into `e2e/helpers.ts`.
- `practice.spec.ts`: open `/practice`, wait until the textbox "Type the passage here" is
  editable, type the passage, expect the button "Practice again" and the text
  "Saved to your profile ✓".
- `public.spec.ts`: open `/race`, wait until editable, type, expect the heading
  "Public race · Results".
- The run builds the app, so stop the dev server first.

**Note:** `docs/TASKS.md` T33 asks for the official Chromium run (`npx playwright install
chromium`, a download of a few hundred MB). Do not download it without the owner's permission,
and leave T33 unchecked unless that run has passed.

**Verify:** `npm run e2e:edge` passes 3 tests, twice in a row.
**Depends on:** P01

## [x] P03 – Checks on GitHub

**Goal:** Every push is checked by GitHub. The application itself stays offline.

**Files:** new `.github/workflows/ci.yml`, `README.md`.

- Triggers: `push` to `main` and `pull_request`.
- Job `check` on `ubuntu-latest` and `windows-latest`: checkout, `actions/setup-node` with
  `node-version-file: .nvmrc` and npm cache, `npm ci`, `npm run check`, `npm run build`.
- Job `e2e` on `ubuntu-latest`: `npm ci`, `npx playwright install --with-deps chromium`,
  `npm run e2e`.
- No secrets, no deployment, no other third-party actions.
- Line endings: if the Windows job fails the Prettier check only because of CRLF, add
  `* text=auto eol=lf` to `.gitattributes` and say so in your report.

**Verify:** `npm run check` and `npm run build` pass locally. The workflow runs only after a push:
ask the owner before pushing. If GitHub rejects the push because the sign-in lacks the
`workflow` permission, tell the owner; do not change credentials.
**Depends on:** P02

## [x] P04 – One place that saves results

**Goal:** Races and practice save through one service that later features can hook into.

**Files:** new `apps/server/src/results/recorder.ts` (+ test); `src/deps.ts`, `src/index.ts`,
`src/race/persist.ts`, `src/realtime/io.ts`, `src/http/routes/practice.ts`, `test/helpers.ts`.

```ts
export interface ResultRow {
  userId: string | null; guestId: string | null; isBot: boolean; displayName: string;
  sushi: string; mode: RaceMode; slot: number; place: number | null; finished: boolean;
  wpm: number; accuracy: number | null; durationMs: number | null; progressChars: number;
}
export interface RaceRecord {
  id: string; mode: RaceMode; roomCode: string | null; passageId: string; racerCount: number;
  startedAt: Date; endedAt: Date; results: ResultRow[];
}
export interface SavedEvent { raceId: string; mode: RaceMode; userIds: string[] }
export interface ResultRecorder {
  /** writes the race and its results, then runs the hooks; throws if the write fails */
  recordRace(record: RaceRecord): Promise<void>;
  onSaved(hook: (event: SavedEvent) => void | Promise<void>): void;
}
export function createResultRecorder(prisma: PrismaClient): ResultRecorder;
```

- `userIds`: distinct non-null user ids in the results.
- Hooks run in registration order after a successful write. A failing hook is logged with
  `log.error` and affects neither the caller nor other hooks.
- `Deps.results` holds the single recorder.
- `saveRaceResults(results, race)` builds the record and keeps "never throws".
- The practice route calls `deps.results.recordRace`; a failed write still returns a 500.
- No other code may call `prisma.race.create` outside `recorder.ts` and test fixtures.

**Tests:** both rows written; hook receives user ids only; failing hook is contained; failed write
runs no hook.

**Verify:** `npm run check`; `npm run e2e:edge`.
**Depends on:** P03

## [x] P05 – Split the race and add rule hooks

**Goal:** `Race.ts` under 300 lines, with a place for mode rules that avoids new `if`s.

**Files:** `apps/server/src/race/Race.ts`, new `race/{raceOutput,raceRacers,rules}.ts` (+ test),
`eslint.config.js`.

1. Move `toRacerDTO`, `snapshot`, `broadcastState`, `broadcastTick` to `raceOutput.ts` as
   functions taking the race; move racer construction, `lowestFreeSlot`, `compactSlots` and the
   rematch reset of one racer to `raceRacers.ts`. `Race` keeps public methods with the same names
   that call them. Make `emitter`, `now` and `rng` readable where the new files need them.
2. If still over 300 lines, move membership methods (`addHuman`, `addBot`, `removeRacer`,
   `replaceBotWith`, `leave`, `markDisconnected`) into `raceMembers.ts` the same way.
3. `rules.ts`:

   ```ts
   export interface RaceRule {
     /** at GO, after every racer is RACING */
     onGo?(race: Race): void;
     /** each tick, after a bot moved; return true if the hook ended that bot's race */
     onBotProgress?(race: Race, racer: RacerState): boolean;
     /** for each racer when a rematch resets the round */
     onRoundReset?(race: Race, racer: RacerState): void;
   }
   ```

4. `RaceOptions.hooks?: RaceRule[]`; `Race.hooks` (default empty, replaceable). Call them at the
   points described. When `onBotProgress` returns true, skip the finish check for that bot and
   mark the state changed.
5. Rename `markDnf` to `dnf` and make `dnf` and `checkEnd` public so rules can use them.
6. Remove the `Race.ts` exception from `eslint.config.js`.

**Tests:** a fake rule sees each hook; one that returns true stops a bot from finishing; existing
race tests unchanged.

**Verify:** `npm run check`; `npm run e2e:edge`.
**Depends on:** P04

## [x] P06 – A reusable solo typing run

**Goal:** Countdown, typing, finish and the one-lane track become reusable.

**Files:** new `web/src/hooks/useSoloRun.ts`, `components/session/SoloStage.tsx` (+ tests),
new `shared/src/racer.ts`; `shared/src/index.ts`; `hooks/usePracticeSession.ts`,
`routes/PracticePage.tsx`, `test/fixtures.ts`.

```ts
export type SoloPhase = 'idle' | 'countdown' | 'racing' | 'finished' | 'failed';
export interface SoloResult { wpm: number; accuracy: number; durationMs: number }
export interface SoloRun {
  phase: SoloPhase;
  /** local Date.now() of GO */
  goAt: number | null;
  perfGo: number | null;
  engine: TypingEngine;
  result: SoloResult | null;
  start(text: string): void; // reset the engine and start the countdown
  fail(): void;              // racing → failed; the input locks
  stop(): void;              // back to idle; timers cleared
}
export function useSoloRun(opts: {
  countdownMs: number;
  onFinish?: (result: SoloResult, state: EngineState) => void; // once per run
}): SoloRun;

// shared/src/racer.ts
export function makeRacer(
  p: Pick<RacerDTO, 'racerId' | 'displayName' | 'sushi'> & Partial<RacerDTO>,
): RacerDTO; // not a bot or host, connected, WAITING, zero progress, nulls elsewhere
```

- `SoloStage` props: `run`, `racer: Pick<RacerDTO, 'displayName' | 'sushi'>`, `placeholder?`,
  `finishedSlot?`, `between?: ReactNode`. It renders the one-lane `Track` with the countdown
  overlay, then `between`, then a `Card` with `TypingPanel`; it focuses the input at GO and uses
  `useCountdown` and `useElapsed`.
- `usePracticeSession` keeps its current interface and is rebuilt on `useSoloRun` (it keeps only
  loading, errors, recent passages and saving). `PracticePage` uses `SoloStage`. The page must
  look and behave exactly as before.
- The web test fixture keeps its signature and calls the shared `makeRacer`.

**Tests:** countdown to racing with fake timers; `onFinish` once; `fail` locks; `stop` and unmount
clear timers. `PracticePage.test.tsx` passes unchanged.

**Verify:** `npm run check`; `npm run e2e:edge`; manual: finish, retry and "New text" in practice.
**Depends on:** P05

## [x] P07 – Mode list and Play page

**Goal:** Adding a mode means adding one entry.

**Files:** new `web/src/modes/registry.ts`, `routes/PlayPage.tsx` (+ test), `router.tsx`,
`components/layout/Header.tsx`.

```ts
export type ModeGroup = 'race' | 'solo' | 'coop' | 'training';
export interface ModeDef {
  id: string; name: string; description: string; to: string; group: ModeGroup;
}
export const MODES: readonly ModeDef[];
```

- Entries: `public` "Public race" "Race others now. Bots fill empty seats." `/race` (race);
  `practice` "Practice" "Just you and the belt." `/practice` (solo).
- `/play`: heading "Play"; one section per non-empty group in the order Race, Solo, Co-op,
  Training; each mode a card that links to it.
- Header navigation: Race, Practice, Play, Leaderboard (desktop and mobile menus).

**Tests:** every entry is rendered under its group; empty groups hidden.

**Verify:** `npm run check`; `npm run e2e:edge`; check the header at phone width.
**Depends on:** P06

## [x] P08 – One server factory and handler modules

**Goal:** One function builds the whole server; no attaching of services afterwards.

**Files:** new `apps/server/src/server.ts`; `src/{app,index}.ts`, `test/helpers.ts`,
`http/routes/stats.ts`; `realtime/handlers.ts`, new `realtime/{wrap.ts,handlers/race.ts,
handlers/rooms.ts}`.

```ts
export interface LiveServices { io: SrServer; manager: RaceManager }
export function createApp(deps: Deps, live?: LiveServices): Express;
export function createServer(deps: Deps): {
  server: http.Server; app: Express; io: SrServer; manager: RaceManager;
};
```

- Socket.IO must be attached before Express handles requests:

  ```ts
  let handle: http.RequestListener = (_req, res) => res.writeHead(503).end();
  const server = http.createServer((req, res) => handle(req, res));
  const { io, manager } = createRealtime(server, deps);
  const app = createApp(deps, { io, manager });
  handle = app;
  ```

- Without `live`, the stats route reports zero races and zero racers (as now).
- Remove `LiveStatsRef` and `app.liveStats`; update tests that used them.
- `index.ts` and `createTestServer` both use `createServer`.
- `wrap` moves to `wrap.ts` (still exported from `handlers.ts`). `registerHandlers` calls
  `registerRaceHandlers` and `registerRoomHandlers`. Event names and behaviour unchanged.

**Tests:** `/api/stats/live` reflects a running race through `createServer`; socket tests
unchanged.

**Verify:** `npm run check`; `npm run e2e:edge`; build check; start the dev server and play one
race.
**Depends on:** P07
