# Sushi Racer – Improvement plan

Twenty improvements to stability, security, speed, code quality and design. Written 2026-12-08
against commit `a985a22` (command line plan finished up to K08). They were picked from 40
candidates; §7 lists all 40 and why the other 20 were left out.

This is a **separate plan**, like `COMMAND_LINE_PLAN.md`. Its tasks are taken from this file
only, in the order of §4. Start it after the command line plan (K09, K10) is finished, unless the
owner says otherwise.

## 1. Goals

- **Stability:** one bug must not stop the whole server; restarts, lost connections and slow
  requests must not leave players stuck.
- **Safety of data:** backups happen without anyone remembering; old data is tidied away.
- **Speed:** the first page loads less than half of today's JavaScript and fonts; leaderboards
  stay fast with many results.
- **Quality:** mistakes like a forgotten `await` are caught by the checks.
- **Design:** every page has its own title and the same loading, empty and error states.

Nothing here changes how a game plays.

## 2. Rules for every task

- Everything in `CLAUDE.md` applies: offline only, **no anti-cheat**, no new dependencies, exact
  names, tests next to the code, files under 300 lines.
- None of the 20 tasks needs a new package. If one seems to, stop and ask.
- Rate limits (R13) protect the server from floods. They must never judge typing speed or
  results.
- Refactors (R14, R16) keep behaviour the same: existing tests must pass **unchanged**. If an
  assertion would have to change, stop and ask.
- Standard checks: `npm run check`. Tasks with screens also get a browser pass (HANDOFF §7).
- Each task: check it off here (`## [ ]` → `## [x]`), add a few lines to `docs/wave2/NOTES.md`,
  commit `<ID>: <title>`.

## 3. Decisions for the owner

Each has a recommended default. A task that depends on an open decision uses the default unless
the owner chose otherwise.

| # | Question | Recommended default | Task |
| - | -------- | ------------------- | ---- |
| D1 | After a crash the server cannot recover from, exit or keep running? | Log and exit; `launch.mjs` and Docker restart it (at most 5 times in 10 minutes) | R01 |
| D2 | How long may a shutdown wait for running races? | 20 s, then stop anyway | R03 |
| D3 | When is a guest old enough to delete? | No results of any kind and older than the guest cookie (`GUEST_TTL_MS`) | R05 |
| D4 | Automatic backups: how often and how many kept? | Once a day, keep the newest 7 automatic ones; manual backups are never deleted | R06 |
| D5 | Where does "Change password" live? | A dialog from the account menu, plus a `password` command | R11 |
| D6 | Write logs to a file in the offline package? | Yes, `logs/sushi-racer.log`, one file per day, keep 14 days | R12 |

## 4. Order of work

| Phase | Tasks | Checkpoint |
| ----- | ----- | ---------- |
| A Server stability | R01 crash-proof game loops · R02 tracked timers · R03 graceful shutdown · R04 database settings and checks | after R04 |
| B Data | R05 tidy old data · R06 automatic backups · R07 database errors | after R07 |
| C Client stability | R08 socket retry · R09 error screen · R10 request timeouts | after R10 |
| D Security | R11 change your own password · R12 request log · R13 rate limits and CSP | after R13 |
| E Speed | R14 load pages on demand · R15 Latin fonts only · R16 leaderboard and profile in the database | after R16 |
| F Quality and design | R17 promise lint · R18 page titles · R19 loading, empty and error states · R20 end-to-end tests | after R20 |

**Checkpoints:** `npm run check`, `npm run build`, `npm run e2e:edge`, a browser pass over what
changed, then report to the owner and wait.

---

## [x] R01 – Crash-proof game loops

**Why.** Races and raids run on timers. An exception inside a timer is uncaught and stops the
whole Node process, so one bug in one race ends every game on the server.

**Change.**
- `apps/server/src/race/Race.ts`: `later()` and the tick `setInterval` call their function inside
  `try/catch`. On an error: log it (`log.error` with `raceId` and the stack), then end that race
  safely (`finish()`, falling back to `dispose()` if `finish()` throws too). Other races go on.
- `apps/server/src/coop/Raid.ts`: the same for its ticker and timers.
- `apps/server/src/index.ts`: `process.on('unhandledRejection')` logs and continues;
  `process.on('uncaughtException')` logs, then follows D1.
- `scripts/package-offline/launch.mjs`: if D1 is "exit", restart the server after 2 s, at most 5
  times in 10 minutes, printing why.

**Tests.** A race whose hook throws inside a tick ends as FINISHED, is logged, and a second race on
the same manager keeps ticking (fake timers). The same for a raid.

**Done when** a thrown error inside any race or raid timer ends only that game.

## [x] R02 – Tracked timers

**Why.** `RaceManager` starts timers it never keeps: the lobby disconnect grace in `disconnect()`
and the results linger in `createRace()`. They can fire after a race is gone, and nothing can
stop them on shutdown or in tests.

**Change.**
- `RaceManager` keeps these timers (per race, cleared in `deleteRace()`), and gains `dispose()`
  that deletes every race and clears every timer.
- `RaidManager.dispose()` already exists: check it clears all timers too.
- `server.ts` returns both managers (it does); R03 uses their `dispose()`.

**Tests.** After `dispose()`, `vi.getTimerCount()` is 0 with races in every state. A lobby grace
timer for a deleted race does nothing.

## [x] R03 – Graceful shutdown

**Why.** Today `Ctrl+C` closes sockets at once and exits after 3 s. Races in progress vanish
without a result, and their results may be half written.

**Change.** In `index.ts`, on SIGINT/SIGTERM:
1. Set a server notice "The kitchen is closing for a moment. Finish your race!" (the existing
   `ServerNotice`, broadcast to every socket).
2. Refuse new games: `queue:join`, `room:create`, `room:start`, `raid:create`, `raid:start` answer
   a `GameError` with a clear message.
3. Wait until no race is COUNTDOWN or RACING and every pending result save has settled, at most D2.
   `saveRaceResults` and `saveRaid` promises are tracked in a set so they can be awaited.
4. `manager.dispose()`, `raids.dispose()`, close Socket.IO and HTTP, disconnect Prisma, exit 0.
- A second Ctrl+C exits at once.
- Windows only delivers SIGINT (Ctrl+C); that is enough for the offline package.

**Tests.** With fake timers: a running race finishes and is saved before shutdown completes; a
`room:create` during shutdown is refused; the wait never exceeds D2.

## [x] R04 – Database settings and checks

**Why.** SQLite runs with WAL but no busy timeout, so two writes at the same moment can fail with
"database is locked". The server also starts happily with missing migrations or a missing web
build and fails later, and `/api/health` says OK even when the database is broken.

**Change.**
- `db.ts`: rename `enableWal()` to `configureDatabase()`. Find out how Prisma 6 applies SQLite
  settings to **every** pooled connection (a pragma sent once reaches only one connection). Apply
  a busy timeout of 5 s and `synchronous = NORMAL`. Record what you found in NOTES.
- Startup check (new `apps/server/src/startupCheck.ts`): the database answers; no migration in
  `prisma/migrations` is missing from `_prisma_migrations`; at least one passage is active; in
  production, `WEB_DIST_DIR/index.html` exists. Each failure prints one plain sentence saying what
  to run (for example `npm run db:deploy`), then exits 1.
- `/api/health`: runs `SELECT 1` with a 2 s limit; answers 503 `{ ok: false }` when it fails.

**Tests.** Startup check with a missing migration and with no passages; health with a database
that throws.

**Verify.** `node scripts/load-test.mjs` with 60 players: no "database is locked" in the log.

## [x] R05 – Tidy old data

**Why.** Every visit without a cookie creates a guest row and nothing ever deletes old guests or
expired sessions, so both tables only grow.

**Change.** New `apps/server/src/maintenance/cleanup.ts`, run 1 minute after start and then every
6 hours (timer `unref()`'d, cleared by R03):
- delete sessions whose `expiresAt` has passed;
- delete guests matching D3: no `RaceResult`, no `GameResult`, no `DailyAttempt` (its
  `identityKey` is `g:<id>`), not claimed, and older than `GUEST_TTL_MS`.
- Log how many rows went. Work in batches of 500 so the database is never locked for long.

**Tests.** Expired and live sessions; a guest with a result, a guest with a daily attempt, a fresh
guest and an old empty guest: only the last is deleted.

## [x] R06 – Automatic backups

**Why.** Backups exist (`admin/backup.ts`) but only run when an admin presses the button or runs
`db:backup`.

**Change.**
- New config `SR_BACKUP_EVERY_HOURS` (default 24, `0` = off) and `SR_BACKUP_KEEP` (default 7),
  per D4, in `config.ts` and `.env.example`.
- A scheduler next to R05's makes `sushi-auto-<stamp>.db` files with `backupDatabase()`, then
  deletes the oldest `sushi-auto-*.db` beyond the limit. Files without `auto` (manual backups) are
  never touched.
- The admin Server tab shows the time of the last automatic backup.

**Tests.** Scheduling with fake timers; pruning keeps the newest N automatic files and every manual
file (temporary folder).

## [x] R07 – Database errors

**Why.** Prisma's "record not found" (`P2025`) and "already exists" (`P2002`) reach the error
handler as 500s, for example when two admins delete the same user at once. Only signup handles
`P2002` today.

**Change.** `http/errors.ts`: map `P2025` to 404 `NOT_FOUND` and `P2002` to 409 with a plain
message. Keep signup's own `usernameTaken()` message. Do the same in socket `wrap()` for
`GameError`-style answers.

**Tests.** A route that deletes a missing row answers 404, not 500.

## [x] R08 – Socket retry after a refused connection

**Why.** If the server refuses the socket handshake (`NO_IDENTITY`, for example after the guest
row was deleted, which R05 makes more likely), Socket.IO does not retry by itself. The page shows
"Reconnecting…" forever.

**Change.** `context/IdentityContext.tsx`: on `connect_error`, if `socket.active` is false, call
`refresh()` (which creates a fresh guest) and connect again, with backoff 1 s, 2 s, 4 s … up to
30 s. Reset the backoff on `connect`.

**Tests.** A fake socket that fails with `active = false` leads to `/api/me` and a new connect; the
delays grow.

## [x] R09 – Error screen

**Why.** No route has an `errorElement`, so any render crash shows React Router's raw developer
page.

**Change.** A pathless layout route inside `AppShell` with `errorElement: <RouteError />`, so the
header stays. `RouteError` says "Something went wrong in the kitchen.", offers **Reload** and
**Home**, and focuses its heading. In development it also shows the error message.

**Tests.** A route that throws renders the error screen with the header still present.

## [x] R10 – Request timeouts

**Why.** `lib/api.ts` has no timeout, and `useApi` cannot cancel. A server that hangs leaves a
page loading forever.

**Change.** `request()` takes an optional `AbortSignal` and aborts after 15 s with
`ApiError(0, 'INTERNAL', 'The kitchen is taking too long. Try again.')`. Use an
`AbortController` (not `AbortSignal.any`, for older browsers on school machines). `useApi` passes
a signal and aborts on unmount or path change.

**Tests.** A fetch that never answers rejects after 15 s (fake timers); unmounting aborts.

## [x] R11 – Change your own password

**Why.** Only an admin can reset a password (`admin:reset-password` or the admin page). Players
cannot change theirs or sign out a lost device.

**Change.**
- `POST /api/me/password` `{ current, next }`: accounts only, `passwordSchema` for `next`, rate
  limited like login, wrong `current` → 401 `BAD_CREDENTIALS`. On success every other session of
  the account is deleted; this one stays.
- `POST /api/me/signout-others`: deletes every other session.
- Web per D5: a dialog with three password fields (current, new, repeat) and a "Sign out other
  devices" button; toast on success. Add the `password` command to the command line.

**Tests.** Server: success, wrong current, guest refused, other sessions gone, own session kept.
Web: the form validates, shows field errors and calls the API.

## [x] R12 – Request log

**Why.** The server logs errors only. When a player says "it was slow", there is nothing to look
at, and in the offline package the log vanishes when the window closes.

**Change.**
- Middleware in `app.ts` logs each `/api` request when it ends: method, path without query,
  status, duration. `debug` for normal requests, `info` above 500 ms, `warn` for 5xx.
- `logger.ts`: optional `LOG_FILE` (per D6) appends the same JSON lines to a daily file and
  deletes files older than 14 days. `launch.mjs` sets it for the offline package.

**Tests.** A 500 response is logged at `warn` with its duration; file rotation in a temporary
folder.

## [x] R13 – Rate limits and CSP

**Why.** Only signup and login are limited. A buggy or scripted tab can create rooms, raids and
guests without end. The login limit is per IP and username, so one IP can try many usernames. The
CSP allows websocket connections to any host.

**Change.**
- Reuse `createRateLimiter`: `room:create` and `raid:create` 10 per minute per identity (socket
  answers `RATE_LIMITED`); new guests 60 per 10 minutes per IP (generous: a school behind one
  address must still work); logins also 50 per 5 minutes per IP.
- CSP `connect-src`: `'self'` only. Check that sockets still connect in Edge and Firefox, over
  plain HTTP on the LAN address and on `localhost`. If any fails, keep `ws:`/`wss:` and say why in
  NOTES.

**Tests.** The 11th room in a minute is refused; the 61st guest from one IP gets 429; the CSP
header.

## [x] R14 – Load pages on demand

**Why.** The build is one 736 KB JavaScript file. A player who only races downloads the admin
screens, studios, raids and the Sushi Run too.

**Change.** In `router.tsx`, use React Router's `lazy` route property for every page except
Home, Race, Practice, Room, Login and Signup. Show a `Spinner` while a page loads. Split React and
`socket.io-client` into a vendor chunk.

**Target.** The first page needs under 350 KB of JavaScript (report before and after).

**Tests.** Existing route tests keep passing; if one needs to wait for a lazy page, use `findBy…`
(that is not a weakened assertion). Production build opens every page.

## [x] R15 – Latin fonts only

**Why.** The build ships Cyrillic, Greek, Vietnamese and Hebrew fonts the English-only game never
uses (about 1 MB of the 2.2 MB `dist`).

**Change.** In `main.tsx`, import the `latin-<weight>.css` files of each `@fontsource` package
instead of `<weight>.css`. Check that `latin` covers every character in `passages.json`,
`snippets.json` and the UI (curly quotes, dashes, é). If something is missing, add `latin-ext`
for that font only.

**Verify.** Build size before and after; every page looks the same.

## [x] R16 – Leaderboard and profile in the database

**Why.** `stats/leaderboard.ts` loads every finished result of every user into memory, and
`stats/profile.ts` loads every result of one user. Both get slower with every race.

**Change.** Compute in SQLite with `$queryRaw` (window functions): best WPM per user with that
row's accuracy; average of the newest `AVG_BOARD_MIN_RACES` per user; counts and averages for the
profile. Fetch only the rows the chart and the recent list show. Keep the 30 s cache.

**Rule.** A refactor: the existing leaderboard and profile tests pass unchanged.

**Tests.** Add a comparison test: random results for 30 users, old and new code give the same
boards. Report timings with 50 000 results.

## [x] R17 – Promise lint

**Why.** A forgotten `await` loses errors silently (`saveRaid` is called with `void` on purpose,
but nothing would catch one by mistake).

**Change.** In `eslint.config.js`, turn on type-aware linting for `apps/*/src` and
`packages/*/src` and add `@typescript-eslint/no-floating-promises` and
`@typescript-eslint/no-misused-promises` (both already in `typescript-eslint`). Fix each finding:
`await`, `.catch` with a log, or `void` with a comment saying why.

**Verify.** `npm run lint` passes; note how much slower it got.

## [x] R18 – Page titles

**Why.** No page sets `document.title`, so every tab and history entry reads "Sushi Racer", and
screen readers announce nothing new on navigation (WCAG 2.4.2).

**Change.** `useDocumentTitle(title)` sets `<title> · Sushi Racer`. Every page calls it: "Race",
"Practice", "Room ABC234", "sushi_fan's profile", "Leaderboard", "Admin" and so on. Home keeps
"Sushi Racer".

**Tests.** A few pages set the expected title; the title follows a route change.

## [x] R19 – Loading, empty and error states

**Why.** Each page shows loading and errors its own way; some show nothing while loading, and
few offer a retry.

**Change.** `components/ui/LoadState.tsx` with three forms: loading (spinner and text), empty
(sushi art and a short line, optional action) and error (message and **Try again**, which calls
`useApi().reload`). Use it on every page that uses `useApi`: Leaderboard, Profile, Achievements,
Wardrobe, Daily board, Theme gallery, Studio lists and the admin tabs. Follow DESIGN tokens; if
DESIGN has no wording for these states, propose it to the owner before building.

**Tests.** The component in all three states; Leaderboard shows the error with a working retry.

## [x] R20 – End-to-end tests

**Why.** The three end-to-end tests cover practice, a public race and a private room. Accounts,
raids and lost connections are never tested in a real browser.

**Change.** New specs in `e2e/`:
1. sign up, log out, log in again, change password (R11);
2. two players win or lose a raid;
3. the connection drops mid-race (`context.setOffline`) and comes back: the banner shows, the
   race continues and the result is saved;
4. an unknown page and the error screen (R09).

**Verify.** `npm run e2e:edge` passes three times in a row (no flaky tests).

---

## Phase G – The left-out improvements

Added 2026-12-08 at the owner's request: the candidates of §7 that were not tasks above. Of the 40,
26 were already covered by R01–R20 (several tasks cover two), so 14 remain. Same rules as §2.

## [x] R21 – Shared idle timers for rooms and raids

**Why.** `Rooms.checkIdle` and `RaidManager.tidy` each keep their own "close after 30 minutes
empty" timers in their own way.

**Change.** `apps/server/src/race/idleTimers.ts`: `IdleTimers<K>` with `arm(key, ms, fn)` (no-op
if armed), `disarm(key)`, `clearAll()`. Both managers use it; `Race.idleTimer` goes away. Refactor:
existing tests unchanged.

## [x] R22 – Safe timers in one helper

**Why.** `Race` and `Raid` each manage timer lists by hand, and R01 had to guard both.

**Change.** `apps/server/src/race/gameTimers.ts`: `GameTimers` with `later`, `every`, `clear`,
each call guarded by R01's error handler. `Race` and `Raid` use it, which also shortens `Race.ts`.

## [x] R23 – Test coverage

**Why.** Nobody knows which code no test runs.

**Change.** Needs `@vitest/coverage-v8` (a new dev dependency: **ask the owner before
installing**). `npm run coverage` prints a summary for each workspace; no threshold at first.

## [x] R24 – Docker hardening

**Why.** The image runs as root and has no health check. Docker is not installed here, so this
cannot be tested: say so in the report.

**Change.** Run as the `node` user (the data folder owned by it), `HEALTHCHECK` on `/api/health`
using Node's `fetch`, `init: true` in `docker-compose.yml` so signals reach the server (R03).

## [x] R25 – More of the game on the home page

**Why.** Boss, Raid, Defense, Endless and the Sushi Run are only reachable through "Play".

**Change.** A "More ways to play" section on the home page under the hero: one small card per mode
of `MODES` that is not already a hero button, linking to it, with a "See all" link to `/play`.

## [x] R26 – Mode cards with art and your best

**Why.** Play page cards are text only.

**Change.** `ModeDef` gains `art` (a sushi kind, drawn with the existing `Sushi` component) and an
optional `game` (a `GameKind`). Cards with a `game` show "Your best: N" from
`/api/games/:game/mine` once loaded (nothing while loading or on error).

## [x] R27 – Check stored browser data

**Why.** `lib/raceStorage.ts` trusts whatever JSON is in session storage (`as T`). Edited or old
data could break a reload into a race.

**Change.** Small guards (`isCurrentRace`, `isEngineSnapshot`); anything else reads as `null`.
Tests with wrong shapes.

## [x] R28 – No polling in hidden tabs

**Why.** The home page asks for live stats every 10 s even in a background tab.

**Change.** `useVisibleInterval(fn, ms)`: runs only while the page is visible, and once at once
when it becomes visible again. Used by `HomePage` and `DailyCard`.

## [x] R29 – Dialog names

**Why.** `Dialog` sets `aria-label` and also shows the same text as a heading.

**Change.** `aria-labelledby` pointing at the heading (`useId`). Test the accessible name.

## [x] R30 – No light flash in dark mode

**Why.** The dark class is set by React, after the script has loaded. Until then a dark-mode
player sees the light page.

**Change.** `apps/web/public/theme-boot.js` (an external file, because the CSP forbids inline
scripts), loaded in `<head>` before the app: reads `sr.theme`, `sr.world` and the stored page
colour and sets the class and background. `PrefsContext` stores the colour it applies.

## [x] R31 – CI extras

**Why.** CI has never run (pushing is the owner's call), but when it does it should check
dependencies and keep traces of failed browser tests.

**Change.** `npm audit --omit=dev --audit-level=high` in the check job; upload
`playwright-report/` when the e2e job fails. Do not push.

## [x] R32 – Bundle size budget

**Why.** Keep R14's gain.

**Change.** `scripts/check-bundle.mjs` reads `apps/web/dist/index.html`, adds up the JavaScript
the first page loads (entry and its preloaded chunks) and fails above 350 KB. `npm run size`;
CI runs it after the build.

## [x] R33 – Remove `racesById`

**Why.** `RaceManager.racesById` builds a new map on every call and nothing uses it.

**Change.** Delete it.

## [x] R34 – Typed socket emitter

**Why.** `realtime/io.ts` casts `io.to(id).emit` to an untyped function, so a wrong payload there
would not be caught.

**Change.** Remove the cast; if TypeScript cannot follow the generic, keep one narrow, commented
cast inside a typed helper.

## Phase H – Continuous improvements

Added 2026-12-09: the owner asked for an open-ended loop, one improvement at a time (find the
weakest spot, write it here, build it, commit it). Same rules as §2.

## [x] R35 – Admin tab tests

**Why.** Coverage (R23) showed the admin tabs barely tested: Passages 7%, Notice 15%, Settings 21%, Themes 14% of lines. A broken control room would only be found when an admin needs it.

**Change.** components/admin/tabs.test.tsx renders each tab on its own and checks what it sends: broadcast send and clear, each setting switch, passage search, filter and on/off, and deleting a shared theme only after confirming.

**Tests.** The test file itself; no app code changes.

## [x] R36 – Tested admin recovery tools

**Why.** admin:reset-password and admin:promote are the only way back into an offline install with no email, and had no tests (0% coverage); the reset logic lived inside the CLI file where no test could reach it.

**Change.** Move the reset into scripts/reset.ts (resetPassword returns ok or an error); the CLI only parses arguments and prints. Behaviour unchanged.

**Tests.** scripts/adminTools.test.ts against the test database: new password works, all sessions end, any capitalisation of the name, a too-short password changes nothing, unknown names; promote makes an admin or returns null.

## [x] R37 – Game boards in the database

**Why.** The game boards (Endless, Defense, Run, ...) used Prisma's distinct, which SQLite cannot do, so Prisma loaded every result of the game and dropped all but each player's best in memory: the same growth problem R16 fixed for races.

**Change.** stats/gameBoard.ts picks each account's best with ROW_NUMBER() in SQLite, same order and tie-breaks. A new index GameResult(game, userId, score DESC, durationMs, createdAt) serves that order (migration 20261209000000_game_board_index, generated from the schema without touching any database).

**Tests.** stats/gameBoard.test.ts compares old and new boards for every game over 800 random results with many ties; the route tests pass unchanged; SR_STATS_BENCH=1 times 50 000 results.

## [x] R38 – New personal best

**Why.** Nothing tells a player they just beat their best speed, the most rewarding moment of a typing game. The profile shows the best, but only if you go and look.

**Change.** lib/personalBest.ts keeps each racer's best ranked WPM in localStorage (keyed by the racer id, guarded like R27, idempotent per race id so a re-render or reload of the results counts once). RaceResults shows 'New personal best!' with the old best under the stats, and says it to screen readers, when a finished ranked race beats a previous best. Unranked races (code, fog) and DNFs never count. The first race sets a best without a badge.

**Tests.** Unit tests of the pure best-keeping (first race, beat, tie, same race twice, broken storage); RaceResults shows the badge only when beaten.

## [x] R39 – Compact mode cards on phones

**Why.** On a phone the 8 'More ways to play' cards stack in one long column (about 900 px), pushing Live now, Daily and Your stats far below the fold.

**Change.** Small ModeCards use two columns below sm, with the sushi above the name; the description is sr-only below sm so the link name stays complete. Larger screens are unchanged.

**Tests.** ModeCard test: the small card keeps the description in its accessible name and puts the phone-only classes on it.

---

## 5. Not in this plan

Out of scope here: anti-cheat of any kind, new game modes, telemetry or client error reporting to
any server, anything that needs the internet.

## 6. Reporting

After each task, three lines (HANDOFF §10). After each checkpoint, also: what players will notice,
before/after numbers (bundle size, leaderboard time), and anything not tested.

## 7. All 40 candidates

✔ = in this plan (task). The rest were left out for the reason given.

**First list**

| # | Improvement | Result |
| - | ----------- | ------ |
| 1 | Survive crashes in game loops | ✔ R01 |
| 2 | Retry a refused socket connection | ✔ R08 |
| 3 | Friendly error screen | ✔ R09 |
| 4 | Clean up old guests and sessions | ✔ R05 |
| 5 | Rate limits beyond login and signup | ✔ R13 |
| 6 | Graceful shutdown | ✔ R03 |
| 7 | Automatic backups | ✔ R06 |
| 8 | Health check tests the database | ✔ R04 |
| 9 | Time out web requests | ✔ R10 |
| 10 | Load pages on demand | ✔ R14 |
| 11 | Latin fonts only | ✔ R15 |
| 12 | Leaderboard and profiles in the database | ✔ R16 |
| 13 | Share room handling between races and raids | Left out: large refactor of working code, little gain for players |
| 14 | Split the largest files | Left out: they are under the 300-line limit; do it when a task touches them |
| 15 | Stricter lint rules | ✔ R17 |
| 16 | Test coverage and more browser tests | Browser tests ✔ R20; coverage left out (needs a new package) |
| 17 | Harden Docker | Left out: Docker is not installed here, so it cannot be tested |
| 18 | Show more of the game on the home page | Left out: a design change the owner should shape first |
| 19 | Mode cards with art and best scores | Left out: same as 18 |
| 20 | Same loading, empty and error states | ✔ R19 |

**Second list**

| # | Improvement | Result |
| - | ----------- | ------ |
| 21 | Players cannot change their own password | ✔ R11 |
| 22 | Players cannot sign out their other devices | ✔ R11 |
| 23 | Login limit is per IP and username only | ✔ R13 |
| 24 | CSP allows websockets to any host | ✔ R13 |
| 25 | No SQLite busy timeout | ✔ R04 |
| 26 | No startup check (migrations, passages, web build) | ✔ R04 |
| 27 | No request log | ✔ R12 |
| 28 | Logs vanish with the offline package's window | ✔ R12 |
| 29 | Untracked timers in `RaceManager` | ✔ R02 |
| 30 | Prisma "not found"/"exists" errors become 500s | ✔ R07 |
| 31 | `useApi` cannot cancel requests | ✔ R10 |
| 32 | No page titles | ✔ R18 |
| 33 | Stored browser data read without checks (`raceStorage` casts `as T`) | Left out: small risk; most stores already check |
| 34 | Home page polls every 10 s in a hidden tab | Left out: cheap request, small gain |
| 35 | Dialogs labelled twice (`aria-label` and a heading) | Left out: works today; fix when touching `Dialog` |
| 36 | Dark mode may flash light before the script runs | Left out: brief, cosmetic |
| 37 | CI has no dependency audit or test traces on failure | Left out: CI has never run (pushing is the owner's call) |
| 38 | No bundle size budget in CI | Left out: R14 reports the size; add a budget later |
| 39 | `racesById` builds a new map on every call | Left out: tiny cost at this scale |
| 40 | The socket emitter casts away its event types inside `io.ts` | Left out: the `RaceEmitter` interface is already typed; only one line casts |

## 8. Notes

What later tasks need to know (deviations, traps, decisions taken). Kept here rather than in
`docs/wave2/NOTES.md`, which had uncommitted changes of the owner while this plan was built.

- **R01+R22:** Race and raid timers run through `race/gameTimers.ts` (`GameTimers`), so R22 was done with R01. A failing race is handled in `race/raceFailure.ts`, a raid in `coop/raidFailure.ts`. D1 taken as recommended: `uncaughtException` logs and exits; `launch.mjs` now runs the server as a child process and restarts it (5 times in 10 minutes at most).

- **R02+R33:** `RaceManager` keeps its lobby-grace and results-linger timers per race (cleared in `deleteRace`) and has `dispose()` and `pendingTimers`. The unused `racesById` getter was removed here (R33).

- **R03:** New `src/lifecycle/`: `Closing` (refuses public races, room create/start/rematch and raid create/start/rematch while stopping), `PendingWork` (result saves) and `shutDown()`. D2 taken as recommended (20 s). A real Ctrl+C was not tried by hand; the order of events is unit-tested.

- **R04:** Probed on a copy of the database: Prisma 6 already gives every SQLite connection `busy_timeout = 5000` (the URL option `socket_timeout` changes it) and `synchronous = FULL`. Per-connection pragmas cannot be set from the URL, and FULL is the safer choice, so the database settings were left as they were. Added `lifecycle/startupCheck.ts` (database readable, no missing migration, web build in production) and a health check that queries the database (503 when it fails or takes over 2 s).

- **R05:** D3 as recommended: guests older than `GUEST_TTL_MS` (a year), unclaimed and with no race result, game result or daily attempt. Background jobs live in `src/maintenance/` (`startJobs`, `maintenanceJobs`); the cleanup runs 1 minute after start, then every 6 hours, and stops on shutdown.

- **R06:** D4 as recommended: `SR_BACKUP_EVERY_HOURS` (default 24, 0 = off) and `SR_BACKUP_KEEP` (default 7) write `sushi-auto-<stamp>.db` into the backup folder; only those are pruned. After a restart the first backup waits for what is left of the interval (at least 2 minutes). `AdminServerDTO` gained `lastAutoBackupAt`, shown in the admin Server tab.

- **R07:** `knownDbError()` in `http/errors.ts`: Prisma `P2025` → 404 `NOT_FOUND`, `P2002` → 409 `BAD_STATE` (no new error code was added). Used by the REST error handler and socket `wrap()`.

- **R08:** `lib/socketRetry.ts`, used by `IdentityProvider`: only acts when `socket.active` is false (Socket.IO gave up), so normal reconnects are unchanged.

- **R09:** `router.tsx` now exports `pages` (the page list) and `routes` (pages inside `AppShell` behind a pathless route with `errorElement: <RouteError />`).

- **R10:** `apiGet(path, signal?)`; every request gives up after `REQUEST_TIMEOUT_MS` (15 s) with "The kitchen is taking too long. Try again.". A cancelled request rejects with the browser's `AbortError`, which `useApi` ignores.

- **R11:** D5 changed: an Account page (`/account`, linked from the account menu) instead of a dialog, so the command line can open it (`account` / `password`) without a password ever being typed there. Server: `POST /api/me/password` (10 tries per 5 minutes per account; signs out every other session) and `POST /api/me/signout-others`. Unlike the admin sign-out, the other devices' open sockets are not dropped at once; they become guests at their next request or reconnect.

- **R12:** `http/requestLog.ts` logs every API request when it ends (debug; info above 500 ms; warn for 5xx; the query string is left out). `LOG_FILE` / `LOG_KEEP_DAYS` (`logFile.ts`) also write daily files; `launch.mjs` sets `LOG_FILE` to `logs\sushi-racer.log` in the package folder (D6 as recommended).

- **R13:** Limits: `room:create`/`raid:create` 10 a minute per player (`realtime/createLimits.ts`, shared by all sockets; `wrap()` now answers `HttpError`s too); new guests `SR_NEW_GUESTS_PER_10_MIN` per address (default 120, more generous than the plan's 60 so a class behind one address and `load-test.mjs` still work; the server tests set it very high); logins 50 per 5 minutes per address on top of the per-name limit. CSP `connect-src` is `'self'` only; checked in the browser at the end of the plan (see the last note).

- **R14:** Measured: the first page's JavaScript went from 736 KB in one file to 563 KB (app 211 KB + vendor 353 KB; 191 KB gzipped). The 350 KB target was not reachable: React, React Router and Socket.IO alone are 353 KB, so R32's budget is 600 KB instead. Home, Race, Practice, Room, Login and Sign-up stay in the main bundle; every other page uses React Router's `lazy` (`later()` in `router.tsx`). A bar shows at the top while a page loads, and `<main>` is `aria-busy`.

- **R15:** Imports the latin-<weight>.css files. No text in the app needs latin-ext; the arrows, check marks and Japanese neon signs were never in these fonts and use system fonts as before. Browsers already fetched only the subsets a page used, so this shrinks the build and the offline zip (web dist 2.2 MB to 1.3 MB), not page loads.

- **R16:** The boards and profile totals now come from SQLite window functions and aggregates; only one row per user (boards) or 70 rows (profile) leave the database. The 30 s cache stays. Existing tests pass unchanged; stats.compare.test.ts checks every board, period and language plus 30 profiles against the old code (kept in test/reference). With 50 000 results the average board took 238 ms before and 107 ms after; SR_STATS_BENCH=1 reruns the timing.

- **R17:** Type-aware lint is on for apps/*/src and packages/*/src with no-floating-promises and no-misused-promises. 35 findings, none a live bug: every async handler already caught its errors or called helpers that return a result instead of throwing. Each now says so with void (React Router's navigate, JSX handlers, the HomePage poll). Full lint went from about 7 s to about 20 s.

- **R18:** useDocumentTitle sets '<page> · Sushi Racer' on every page; home keeps 'Sushi Racer'. Mode pages use their Play-menu names (Daily Special, Belt Defense, Hungry Chef ABC234, ...), rooms and profiles include the code or name. Admin and Studio set their title inside the allowed view, so a refused visitor sees 'Page not found'.

- **R19:** components/ui/LoadState.tsx has three forms: loading (spinner, 'Loading…' or a label), empty (decorative tamago and a line, optional action) and error (message plus Try again, the DESIGN 4.2 wording). Used by the leaderboard (error and empty; it keeps its skeleton rows per DESIGN), profile, achievements, wardrobe, daily board, game boards, your stats, studio list and all admin tabs, each now with a retry. Admin tables keep their plain 'No ... found' lines; the sushi art felt out of place in a data table. No new wording was needed.

- **R27:** raceStorage now checks what it reads back: isCurrentRace and isEngineSnapshot accept only the exact shape (whole, non-negative counts; no more correct keys than keys). Anything else, including hand-edited or old data, reads as no saved race, so a reload starts fresh instead of breaking. Tests cover ten wrong shapes.

- **R29:** Dialog now uses aria-labelledby pointing at its visible heading (useId) instead of repeating the title in aria-label. The accessible name is unchanged, so existing tests that find dialogs by name still pass; a new test checks the link.

- **R30:** public/theme-boot.js (external, so the CSP still forbids inline scripts) runs in <head> before the first paint and puts back the dark class, the last page background and reduce-motion from localStorage sr.boot. PrefsContext saves sr.boot after each theme change (themes/bootColors.ts) and removes the stand-in background once it has applied the real theme. A first visit with no saved data follows the system dark setting. Tests run the real script in jsdom.

- **R28:** useVisibleInterval runs only while the tab is visible and once at once when it shows again. The home page's live stats (every 10 s) and the daily card's countdown (every 30 s) use it, so a background tab sends no requests.

- **R20:** Four new specs: account (sign up, log out, log in, change password, old password refused), raid (two players lose to the Hungry Chef; winning would take minutes of typing, the loss covers create, join by link, start, attacks and the result screen in about 2.3 min), offline (the race socket is cut through routeWebSocket plus setOffline: the banner shows, the race continues, the result is saved) and errors (unknown address; a lazily loaded page whose file fails shows the error screen and Reload recovers). npm run e2e:edge passed three times in a row, 8 of 8 each time (about 3 min a run). The raid spec runs against the owner's uncommitted raid changes as built from the working tree.

- **R21:** race/idleTimers.ts: IdleTimers<K> with arm (no-op when armed), disarm, clearAll and size; a failing callback is logged, not thrown. Private rooms (keyed by channel id, owned by Rooms) and raid tables (keyed by code) both use it; Race.idleTimer is gone and RaceManager.dispose now also clears room idle timers. Existing tests pass unchanged; idleTimers.test.ts is new.

- **R24:** The server now runs as the node user: the entrypoint starts as root only to hand apps/server/prisma/data and backups to node (so a volume made by an older root image keeps working), then re-runs itself through setpriv with HOME=/home/node. HEALTHCHECK calls /api/health with Node's fetch every 30 s (unhealthy when the database stops answering, R04). docker-compose.yml has init: true and a 30 s stop grace so docker stop reaches the server and R03 can finish races. .dockerignore skips logs/ and release/. NOT TESTED: Docker is not installed on this machine; build and run the image once before relying on it.

- **R32:** scripts/check-bundle.mjs (npm run size) adds up the entry script and the chunks index.html preloads and fails above 600 KB, not the 350 KB written above: R14 measured 563 KB for the first page (211 KB app + 353 KB vendor), so 350 KB could not pass without splitting React itself. Today: 564 KB. CI runs it after the build.

- **R31:** The check job runs npm audit --omit=dev --audit-level=high and npm run size after the build; the e2e job uploads playwright-report/ and test-results/ when it fails. The audit step is continue-on-error for now: it reports four high advisories in shipped dependencies (deepmerge-ts and effect via Prisma's config package, ws inside socket.io-client, zod), and each fix is a major upgrade (Prisma 7, zod 4) for the owner to decide. Not pushed, so CI has not run it.

- **R34:** TypeScript cannot follow Socket.IO's emit types through a generic event name (they wrap each event for acknowledgements), so as allowed the cast stays, but only inside emitTo<E>, whose signature ties the payload to the event, and it is typed by E instead of (string, unknown). A wrong payload at a call site is now a type error.

- **R25+R26:** components/play/ModeCard.tsx draws each mode with its sushi (ModeDef.art), name and line; the Play page and a new 'More ways to play' section under the home hero (every mode except Public race and Practice, which the hero offers, plus See all) both use it. Deviation: instead of a bare game kind, ModeDef.best is { game, format }, and only Endless Belt (time survived) and Belt Defense (waves) have one: Run, Boss and Raid save only 1 or 0 for won or lost, so 'Your best: 1' would mean nothing. The best shows only once /api/games/:game/mine has a score.

- **R23:** Installed @vitest/coverage-v8 3.2.7 (the owner approved it; same version as vitest; lockfile only gained packages). npm run coverage runs each workspace with a text summary in the terminal and an HTML report in its coverage/ folder (already git- and prettier-ignored); all src files count, tested or not, and there is no threshold. First numbers (lines / branches): shared 97.8% / 94.5%, server 94.6% / 89.6%, web 92.7% / 88.6%.

- **R35:** 8 tests over the notice, settings, passages and themes tabs, each checking the exact endpoint and body. They passed first time: no bugs found, the tabs are now guarded.

- **R36:** resetPassword moved to scripts/reset.ts; the CLI is now a thin wrapper. 5 tests. The real command was also run with an unknown name (read-only): it prints 'No user named ...' and exits 1.

- **R37:** With 50 000 Endless results the board took 263 ms before and 114 ms after (180 ms without the index). Old code kept in test/reference/oldGameBoard.ts. The new migration must be applied before the dev server starts (R04 stops it with 'Run: npm run db:deploy'); the offline launcher, Docker and the e2e setup apply it themselves.

- **R38:** The best is kept per racer id on this device, so an account playing on two computers has two bests (the server knows the true best; fetching it first would delay the results screen). Shown under the stats with the old best, read out through role=status.

- **R39:** R39: small ModeCards go two to a row on phones, sushi above the name, with the description kept for screen readers. The home page's 'More ways to play' went from about 900 px tall to about 380 px at 375 px wide.
