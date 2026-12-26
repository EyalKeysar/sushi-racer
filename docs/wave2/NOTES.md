# Wave 2 notes

Short facts that later sessions need: approved deviations from the plan, new traps, moved files.
Newest last. Format:

```text
## <TaskID> – <date>
- <fact>
```

## P01 – 2026-11-29
- When P01 was committed, the wave 2 plan files (`docs/FEATURE_PLAN.md`, `docs/wave2/`) and the
  planning edits to `CLAUDE.md` and `docs/HANDOFF.md` were not in git yet (written before P01).
  Its commit holds code only. They are expected changes until the owner has them committed.

## P02 – 2026-11-29
- Browser specs run in parallel against one server. Only `public.spec.ts` joins public
  matchmaking; a second spec that does would share its lobby.
- `npm run e2e` (Playwright's own Chromium, TASKS T33) has still not been run.

## P03 – 2026-11-29
- `.gitattributes` now forces LF in every checkout (a CRLF checkout failed the format check on
  213 files). A new Windows script that needs CRLF (`.bat`, `.cmd`) needs its own attribute line.
- The workflow has never run: nothing was pushed. Only the line-ending fix was checked, with a
  local clone using `core.autocrlf=true`.
- The owner asked (during P03) to keep implementing without asking between tasks. Stop-and-ask
  rules for pushing, downloads, new dependencies and deleting data still apply.

## P05 – 2026-11-29
- Besides the listed methods, `raceMembers.ts` also holds `promoteQueued` and
  `expireDisconnected` (needed to get `Race.ts` under the limit). `compactSlots`, `createRacer`,
  `resetRacer` and `humanRacerId` live in `raceRacers.ts`; `Race.ts` still exports
  `humanRacerId`.

## P06 – 2026-11-29
- `PracticeSession` gained one field, `run: SoloRun`, which `PracticePage` passes to `SoloStage`.
- `SoloStage` puts the racer in `DNF` and the track in `FINISHED` for a `failed` run.

## P07 – 2026-11-29
- The fourth navigation link did not fit at 768–1023 px. Header spacing is tighter there and
  `AccountMenu.tsx` shortens the guest/user name, so a fifth link would not fit either.

## P08 – 2026-11-29
- `LiveServices` is declared in `app.ts` (so `app.ts` and `server.ts` do not import each other).
- Phase 0 checkpoint: `check`, `build` and `e2e:edge` passed; phase 0 changed no database
  schema, so no upgrade test was needed. The owner had asked to carry on without stopping.

## F01 – 2026-11-29
- Migrations are created against a scratch database so the owner's `sushi.db` is never touched:
  set `DATABASE_URL` to a temporary `file:` path, then `npx prisma migrate dev --name … --skip-seed`.
  The owner's development database needs `npm run db:deploy` before `npm run dev` works again.
- `parseGameResult` (shared `games.ts`) rejects `meta` with unknown fields.

## F02 – 2026-11-29
- Deviation from the plan: a mistake is detected with `engine.hasError`, not by waiting for
  `lastEvent === 'error-start'`. Several characters in one input event (paste, autocorrect) only
  render the last event, so the planned check let mistakes through. Use `hasError` in later modes.
- Sudden Death practice also keeps `sr.suddenMs` (typing time of the streak) for the result's
  `durationMs`.
- Manual testing against a throwaway database: add a temporary `.claude/launch.json` entry that
  runs a script setting `DATABASE_URL` before `npm run dev -w @sushi/server`, and restore the
  file afterwards (it is tracked).

## F04 – 2026-11-29
- A daily result is stored only as a `DailyAttempt`; it adds nothing to profile statistics.
- A guest's `rank` is the place their time would take among accounts.
- DTOs are in `shared/src/daily.ts`. `http/typedRun.ts` holds the body rules shared by practice
  and daily.

## F05 – 2026-11-29
- `useTargetTyping` reports each change through `onChange`; react to completed words there, not by
  watching `state.completedId` (several characters can arrive in one render).
- `useTypingEngine` keeps the engine if `reset` already moved it to the new text argument.

## F06 – 2026-11-29
- `useEnterKey` is the shared "press Enter to go again" listener; `GameBoard` is reusable
  (`game`, `scoreLabel`, `formatScore`).
- Tests with fake timers that need the reduced-motion class must set `sr.reduceMotion` in
  localStorage: the preferences provider removes a class added by hand.
- Phase 1 checkpoint: `check`, `build`, `e2e:edge` passed. Upgrade test on a copy of the
  owner's database: both migrations applied, all row counts and the WPM sum unchanged, old
  results are ranked.

## F07 – 2026-11-29
- `startDaily` / `finishDaily` now take `{ prisma, passages }`.
- Server test helpers for accounts and admins are in `apps/server/test/admin.ts`; `renderRoutes`
  accepts `{ identity, isAdmin }`.
- `promoteAdmin` is in `scripts/promote.ts` (the CLI is `promoteAdmin.ts`).

## F08 – 2026-11-29
- Kick and end live in `race/raceAdmin.ts`; deleting an account also calls `forgetUser` so a live
  race can still save (the seat keeps its name, without the account).
- The broadcast notice is held by `RaceManager`. Admin disconnects arrive in the browser as
  `disconnect` with reason `io server disconnect`, after which socket.io does not reconnect on
  its own.
- Backups go to `config.BACKUP_DIR` (`SR_BACKUP_DIR` overrides it). Admin list pages start at 1.

## F09 – 2026-11-29
- `passages/keepOnePlayable.ts` guards both the admin switch and studio delete (deleting the last
  playable passage would stop the server from loading).

## F10 – 2026-11-30
- `IdentityContext` now refreshes and reconnects after an `io server disconnect`.
- `components/admin/shared.tsx` has `ConfirmDialog`, `Pager` and `useAdminPost`.
- `NoticeBanner` always renders a `role="status"` region, so page tests may see several.
- Manual testing with an admin: sign up on the scratch database, then run `admin:promote` with
  `DATABASE_URL` pointing at it. The control room's "Back up now" writes into
  `apps/server/backups` even then.

## F12 – 2026-11-30
- `typedChars(passage, progress)` in shared `code.ts` is the character count for every WPM.
- Racer input moved to `race/raceInput.ts` (line limit); `Race.speed` and `takePlace` are public.
- Seeding code uses `seedSnippets` (prisma/snippets.json), called by `seed.ts` and `makeDeps`;
  tests that count passages must filter by `kind`.

## F13 – 2026-11-30
- The web creates every engine with `ENGINE_OPTIONS` (`autoIndent`): it changes nothing for
  prose. Speeds use `typedLength`, which equals the length for prose.
- `components/race/typedText.tsx` holds the caret and colouring shared by `PassageText` and
  `CodeText`; `PassageView` picks one by passage kind.
- `.font-mono` turns ligatures off (JetBrains Mono drew `!=` as one glyph).

## F14 – 2026-11-30
- Packaging is in `scripts/package-offline/`; verify with
  `node scripts/package-offline/verify.mjs <extracted>\sushi-racer .` (all checks passed).
- `scripts/backup.ts` resolves `../../backups` from its own file again: in the package it runs
  from `dist/scripts`, where `config.BACKUP_DIR` would be wrong.
- The owner's earlier hand-built zip was copied to
  `release/sushi-racer-offline-win-x64.pre-wave2.zip` before the first scripted build.
- Phase 2 checkpoint: `check`, `e2e:edge`, package build and verify passed. Upgrade test on a
  copy of the owner's database: four migrations applied; users, races, results and WPM sum
  unchanged; 48 code snippets added.

## F15 – 2026-11-30
- Games save their history through `useSaveHistory(engine, over, key)`; `keyStore` picks the
  server or `localStorage` (the identity context tells it which). New solo modes should call it.
- `keyStore.save` never rejects.

## F17 – 2026-11-30
- `useTimedDrill` + `components/sensei/Drill.tsx`: countdown, clock and growing text; the dojo's
  flow is in `useDojo`.
- `GET /api/games/:game/mine` → `{ count, best }` for accounts and guests.
- Test accounts now get random names (`test/fixtures.ts`): test files share one database, and the
  old per-file counter collided.

## F18 – 2026-11-30
- Finger mapping is in `shared/fingers.ts`; pass `keyFor` from `lib/typingAnalysis` as `keyOf`.
- The "Keys / Fingers" tabs live in `components/race/KeyReport.tsx` (used by `TypingPanel`).
  The Endless game-over screen still shows only the keyboard heatmap (not in the task's files).
- The finger guide is also on the dojo drills, and the dojo report shows "Your fingers" from
  the stored history (the task listed `SenseiPage.tsx` without saying what it should show).

## F19 – 2026-11-30
- Added to the sketched interface: `BossState.shieldMult`, `shieldMs()` (for the countdown
  bar) and `bossKind(name)`. A weak key of space is shown as `SPACE` in the boss's name.

## F20 – 2026-11-30
- The boss's weak keys are the worst weaknesses that some word in `WORDS` contains (up to
  three): a space or a punctuation weakness could never be hit.
- Rating is the profile's average over all races, else 40.
- A hidden tab pauses the fight; coming back counts down again, as in Endless.
- `BossArt`, `BossBar` (+ `Hearts`) and `ShieldPrompt` take plain props, for the raid.
- Checked in the browser (scratch database): one win, one blocked attack, one loss.
- Phase 3 checkpoint (2026-11-30): `check`, `build` and `e2e:edge` passed. Upgrade test on a
  copy of the owner's database: five migrations applied; users, guests, races, results, sessions
  and WPM sum unchanged; 48 code snippets added. Browser pass: practice finger guide and report,
  dojo, boss (also at phone width: spectator banner, no sideways scroll), Play page.

## F21 – 2026-11-30
- `parseThemeSpec` also requires `id` to be 1–64 of `A–Z a–z 0–9 _ -`.
- `usePrefs().theme` is whatever scheme is showing; `worlds`, `world` and `setWorld` are there too.
- The world picker is a native select laid over a globe icon. To fit it, the header is tighter
  below `sm` and at `md`, and the logo's wordmark is hidden below 400px (checked at 320, 400
  and 768).

## F22 – 2026-11-30
- Scenery CSS is in `styles/scenery.css`. The scenery reacts through
  `body:has(.race-near-finish)`; `.scenery-anim` marks anything that must stop with reduced motion.
- The drawing is as wide as the window and anchored at the bottom (at least 45vh tall).
- `useWorldSpec()` works without `PrefsProvider`.
- Screenshotted each world in a ten-racer private room (scratch database).

## F23 – 2026-11-30
- Migration `themes`. `ThemeDTO`/`ThemesDTO` and `THEMES_PER_USER` are in `shared/theme.ts`.
  Another account's theme answers 404 to update and delete.
- Themes made in the browser have ids starting `custom-`. Any other custom id is a server theme:
  `WorldPicker` follows the server (updates it, or falls back to classic once it is gone).
- Server themes are validated on write, on read, and again in the web before use.
- Belt styles are now CSS variables (`--belt-image`, `--belt-size`) set by `data-belt`, so the
  nearest one wins.
- `themes/classic.ts` reads the classic colours from `tokens.css?raw`; Vitest processes only
  that stylesheet (`css.include`). `test/setup.ts` gives jsdom `Blob.text()`.
- Studio link is in the account menu; admins delete shared themes on a new "Themes" tab.
- Browser check (guest, scratch database): export captured, imported and applied. Saving and
  sharing are covered by tests only.

## F24 – 2026-11-30
- Migration `unlocks`. Every number an achievement needs is worked out in
  `server/achievements/playerStats.ts`; later games only need to post their results.
- The web shows toasts for any `unlocked` array in a POST reply (`lib/api.ts` → `lib/unlocks.ts`)
  and for the `achievement:unlocked` event, so new modes need no web code.
- Checking achievements never fails a save (`unlocksFor` logs and returns nothing).
- "An account with old races receives its achievements" is covered by a server test.

## F25 – 2026-11-30
- Migration `loadout` rebuilds the `User` table (SQLite). Upgrade test on a copy of the
  owner's database: users, sessions, results linked to users and foreign keys all intact.
- `shared/cosmetics.ts` has the items and colours; `unlockedBy(slot, item)` links them to
  achievements. Drawing parts moved to `components/sushi/parts.tsx`; trails are `TrailArt.tsx`.
- `useIdentity().setLoadout` saves and reconnects the socket.
- "Two browsers see each other's loadouts" is covered by a socket test (snapshot of a second
  client), not by hand. Wardrobe and achievements pages checked in the browser as a guest.

## F26 – 2026-11-30
- Emotes: rules in `shared/emotes.ts`, race side in `race/emotes.ts`, the setting and unlock
  checks in `realtime/handlers/emotes.ts` (race code stays free of the database).
- Bots also stay quiet when emotes are turned off (`RaceOptions.emotesAllowed`).
- The bar appears once `/api/settings` says emotes are on.
- Alt+1…8 checked in the app's browser (Chromium): bubble shown, typing focus kept. Not checked
  by hand in Firefox.

## F27 – 2026-11-30
- Rules in `lib/photoFinish.ts`, the picture in `lib/photoImage.ts`; the last ticks are kept by
  `useTickHistory` (exposed as `session.ticksOf`).
- The dialog's last button reads "Skip" while the replay runs and "Close" on the still frame.
- Browser check (scratch database): a private room against a bot finished 0.11 s apart; the
  dialog opened and the 1200×630 picture was captured and viewed (not downloaded).
- Phase 4 checkpoint (2026-11-30): `check`, `build` and `e2e:edge` passed. The upgrade test on a
  copy of the owner's database (run after F25, which added the last migration of the phase) kept
  every user, session, race and result.

## F28 – 2026-11-30
- Rules are in `shared/src/defense/`. `previewWave(state)` is exactly what `startWave` will send.
- A ready soy or ginger tower waits until someone is in range. Steps longer than 100 ms are cut
  into pieces.
- Added to the state: `towers[spot].readyInMs`, `nextId`, `queue`, `spawnInMs`.

## F29 – 2026-12-01
- `useDefense({ seed, rating, firstWave, extraHearts, waves })` runs one game (`done` after
  `waves` cleared waves or no hearts); `DefensePlay` is the playing area. Both are meant for
  the Sushi Run.
- All typing goes into `components/defense/KeyCapture.tsx`. Backspace lets go of a word.
- A tower's reach is drawn as the stretch of belt it covers.
- `useRating()` gives your average WPM or 40.
- Browser check (scratch database): a script typing through the game field reached wave 12 with
  no mouse; Escape pause and resume checked with real key presses.

## F30 – 2026-12-01
- Raid code is in `server/src/coop/` (`Raid`, `attacks`, `RaidManager`, `saveRaid`); numbers in
  `shared/constants.ts` (`RAID_*`).
- Decisions where the spec was silent: the next attack is a full interval after the previous one
  ends; rescue, feast and revive words are 5–8 letters like shield words; a grab's rescue task
  is for any other standing player; a joining attempt that is refused keeps your current seat.
- Results are saved for the players still seated when the fight ends.

## F31 – 2026-12-01
- `useRaidSession` (seat), `useRaidTyping` (your word stream), `useRaidTasks` (which task you
  are typing). `RaceEmotes` now takes `seated`, `over` and `names`, so raids and races share it.
- `ShieldPrompt` gained `label`, and `msLeft` is optional (revives have no deadline).
- Raid emotes go through the same `race:emote` events.
- Play page: `ModeDef.join` adds a code box under a card (`components/raid/JoinByCode.tsx`).
- Browser check (scratch database): one window plus two scripted socket players rather than
  three browser windows (tabs on one address share a guest). Won a fight with a grab and a
  shield attack seen, then lost one solo.
- Flaky once: `admin.test.ts` "broadcasts a notice…" hit the 5 s timeout in one full `check`
  during F31; five further runs passed.

## F32 – 2026-12-01
- Rules are in `shared/src/run/`; screens use `reachable`, `reduceRun`, `encounterFor`,
  `canBuy`/`shopPrice` and the `MYSTERIES` texts.
- Added to the sketched state: `encounterSeed`, `bossItems`, `offer`, `shop`, `mystery`, `path`.
- Decisions where the spec was silent: coin multipliers apply to mystery coins too; fog relics
  also move an elite's fog; "0 mistakes" is counted after the chopsticks' forgiveness; the
  shop's cleanse removes the named curse, or the first one held.

## F33 – 2026-12-01
- Migration `runs`. `parseRunState` is in `shared/run/parse.ts`; `dailyRunSeed` in
  `shared/daily.ts`.
- `lib/runStore.ts` picks the server or `localStorage`; server saves are sent one at a time.

## Fix to F15/F17 – 2026-12-01
- A signed-in player opening the dojo or the boss on a fresh page load could get this browser's
  history instead of the server's (child effects ran before the identity effect). `keyStore` and
  `runStore` are now told during render, and `useDojo` waits for the identity.

## F34 – 2026-12-01
- `useRun` holds the run (load, save after every move, forfeit on return, one result).
  Encounter components are in `components/run/`; screens in `routes/run/`.
- `useBossFight(countdownMs, setup)` runs a fight for someone else and posts nothing; the fight
  screen is `components/boss/BossPlay.tsx`. `SoloStage` takes `pacerChars` for a second belt.
- A run's `RUN` result has `durationMs: 0` (the run state keeps no time).
- Run bosses and defenses do not count as Boss or Defense results.
- Browser check (scratch database): one whole run played by a script and won, with every kind
  of node on the way; the result was stored and the saved run cleared.
- Also: towers now stand clear of the belt on every layout (F29).

## F35 – 2026-12-01
- `scripts/load-test.mjs [url] [--rooms] [--players] [--seconds]`. Passed: 60 players for 180 s,
  11775 words, 20 fights, 0 errors, `time:sync` median 3.1 ms, worst 18.7 ms (local machine).
- Passed: Play page groups; scripted audit of 24 pages in 8 looks (contrast, unnamed controls,
  overflow at 1280 and 375 px, console errors), keyboard reach and reduced motion, no findings.
  Fixed on the way: progress bars follow the theme.
- Passed: `check`, build, `e2e:edge` (3 specs). README rewritten, 15 screenshots.
- Upgrade test on a copy of the owner's database from before wave 2 (copy deleted afterwards):
  1 → 10 migrations; old rows of users, sessions, guests, races, results and passages unchanged;
  no broken links; leaderboard and both profiles show the old results; 82 passages. Signing in
  with an old password was not tried (the hashes are unchanged).
- Passed: `npm run package:offline`, then `verify.mjs` on a fresh extraction (all 26 checks).
- Seen before it passed: three verifier runs ended in "server did not start". In traced runs on
  fresh extractions, every thread of the packaged `node.exe` was suspended from outside the app,
  before or just after it began listening. Avast is the active antivirus on this machine and the
  likely cause (not confirmed in its logs). The zip was not rebuilt between the failures and the
  passing run, so the same can happen on another install.
- Not tested: official Chromium `e2e` run, CI, a raid with 3 real browser windows, `Alt+1…8`
  in Firefox.

## Playtest fixes – 2026-12-01
- Boss fights (Weakness Boss, Sushi Run, Hungry Chef) warn for 2 s (`BOSS_WARNING_MS`) before an
  attack: the boss pulses red, a badge on the typing card reads `Attack incoming! Finish your word.`
  and screen readers hear `Attack incoming!`. With reduced motion the glow does not pulse.
  `RaidSnapshot` gained `windingUp`. The raid warns before every attack, steam and grabs included.
- The pop-up word box ignores spaces. A space pressed within 1 s after the pop-up closes is also
  ignored, unless the passage expects one there.

## World scenery redrawn – 2026-12-26
- All ten worlds have new art in depth layers. Each scene is a lazily loaded file; shared pieces are
  in `components/scenery/scene.tsx`, ways of moving (`.sc-*`) in `styles/sceneryMotion.css`.
- `<Move kind s at>` animates its children and rests where it is drawn with reduced motion.
- Colours are theme tokens mixed into `--sr-bg` (`mix()`), so scenes also follow player themes.
- `<Side at>` pulls the edges of the drawing into view on narrow windows.
- `.scenery-wash` tints the content column with the background; text standing on the scenery (footer,
  passage credit) has a `bg-bg/85` backing.

## Docker and releases – 2026-12-27
- `scripts/docker-smoke.sh` runs the built image like an operator would: health, host names, accounts,
  backup, replaced container, clean stop, restore, no network. CI runs it on every push to `main`.
- Fixed: backups were lost with the container (now the `sushi-backups` volume); the health check failed
  with `ALLOWED_HOSTS` set (`scripts/docker-health.mjs`); `docker stop` could not reach the server
  (`KILL` capability, and the entrypoint starts Node directly); compose now passes the settings on.
- To release: write `.github/release-notes/<tag>.md`, push a branch `release/<tag>` to try the build,
  then push the tag. `.github/workflows/release.yml` publishes the zip and both Docker images.

## Security patches

- S01 – 2026-12-11: sockets keep `sessionHash` (hash of the session cookie, null for guests).
  `disconnectSessions` (realtime) drops an account's sockets: all (admin reset/sign-out/delete),
  all but this device (`/me/password`, `/me/signout-others`) or one session (logout, and the old
  session a sign-in replaces). A socket recovered after a drop re-checks its session and is
  dropped if the session is gone; a failed lookup also drops it (the reconnect runs the full
  check). `passwordRouter` and `authRouter` now take the optional `LiveServices`.
- S02 – 2026-12-11: `ALLOWED_HOSTS` (empty = any). `requireAllowedHost` runs first on the whole
  app (static files too) and answers 421 `FORBIDDEN` "Unknown host name."; Socket.IO's
  `allowRequest` refuses too. A name without a port allows any port. Behind `TRUST_PROXY` the
  forwarded host is checked. A bad entry stops the server at start, like `ADMIN_ALLOWED_IPS`.
  `npm run e2e:edge` passed (8/8); the dev server must be stopped first, or Prisma's engine file
  is locked and the build fails with EPERM.
- S03 – 2026-12-11: `CreateLimits.join` allows 30 `room:join` + `raid:join` tries per player per
  minute, failed ones included (`RATE_LIMITED` "Too many tries. Wait a minute."). New
  `realtime/socketThrottle.ts`: `race:progress` and `raid:word` drop silently past 40 per socket
  per second (the first drop of each second is logged). Emotes: a per-socket gate refuses inside
  `EMOTE_COOLDOWN_MS` before the settings read and the database query. Differs from the plan in
  one way: the cooldown starts only when an emote went out (a refused, unknown or locked emote
  starts none, as before, which the existing emote test expects); instead every emote try,
  refused ones included, is capped at 5 per socket per second.
- S04 – 2026-12-11: `auth/password.ts` runs at most `HASH_PARALLEL` (4) scrypt hashes at once;
  others wait in order, and with `HASH_QUEUE_MAX` (64) waiting a new one gets 503
  `RATE_LIMITED` "The server is busy. Try again in a moment." Every hash and check goes through
  it (sign-up, sign-in and its dummy hash, confirm, password change, admin reset, scripts), so
  `auth.ts` needed no change.
