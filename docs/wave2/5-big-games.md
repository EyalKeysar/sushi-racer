# Phase 5 – The big games and release (F28–F35)

## Before you start

- Each game has a pure simulation in `packages/shared` first, then screens.
- Randomness: store `seed` and `draws`; draw number `n` uses `mulberry32((seed + n) >>> 0)` and
  increments `draws`. This keeps states serialisable and repeatable.

## [x] F28 – Belt Defense: rules

**Goal:** The whole simulation, no graphics.

**Files:** new `shared/src/defense/{types,waves,towers,reducer,index}.ts`.

**Basics:** the path is 100 units long. `DEFENSE_HEARTS = 10`, 6 tower spots at path positions
`[12, 27, 42, 57, 72, 87]`, starting coins 40. Phases `BUILD` → `WAVE` → `BUILD` …; `OVER` at 0
hearts. Building happens only in `BUILD`.

**Customers**

| Kind | From wave | Words (hp) | Word length | Speed × | Hearts lost |
| ---- | --------- | ---------- | ----------- | ------- | ----------- |
| NORMAL | 1 | 1 | 4–6 | 1 | 1 |
| FAST | 2 | 1 | 2–4 | 1.5 | 1 |
| BIG | 3 | 3 | 5–7 | 0.6 | 2 |
| VIP | 4 | 1, capitalised and ending `.` `,` `!` or `?` | 5–8 | 1 | 2 |
| BOSS | every 5th | 8 | 5–9 | 0.4 | 3 |

- Wave `n`: `6 + 2n` customers; spawn interval `max(900, 2600 - 100n)` ms; every 5th wave adds one
  BOSS as the last. Other kinds are drawn with weights NORMAL 5, FAST 2, BIG 2, VIP 1 from those
  unlocked.
- Normal crossing time = `max(8, 22 - 0.5n) * clamp(40 / rating, 0.5, 1.8)` seconds.
- Live words never share a first letter (case sensitive, use `pickWord`); if none is available,
  delay the spawn.
- Completing a word removes 1 hp and gives coins equal to its length; with hp left, give the
  customer a new word. At 0 hp it counts as served.
- A customer reaching 100 leaves and costs hearts. Wave ends when all spawned are gone → `BUILD`.
  `cleared` is the highest finished wave. `flawless` stays true while no heart is lost.

**Towers** (range is path units around the spot; level 2 costs the same again, range ×1.3,
cooldown ×0.7)

| Tower | Cost | Effect |
| ----- | ---- | ------ |
| wasabi | 30 | customers within 8 move at half speed |
| soy | 50 | every 6 s removes 1 hp from up to 3 customers within 8 |
| ginger | 70 | every 5 s removes 1 hp from the furthest-along customer within 20 |
| tea | 60 | after each wave restores 1 heart (level 2: 2), never above 10; no range |

Tower damage gives no coins. Soy and ginger never remove a BOSS's last hp.

```ts
export function createDefense(seed: number, rating: number,
  opts?: { firstWave?: number; extraHearts?: number }): DefenseState; // defaults 1 and 0
// extraHearts raises both the starting hearts and the maximum
export function startWave(s: DefenseState): DefenseState;
export function stepDefense(s: DefenseState, dtMs: number): DefenseState;
export function serveWord(s: DefenseState, customerId: string): DefenseState;
export function buildTower(s: DefenseState, tower: TowerKind, spot: 0|1|2|3|4|5): DefenseState;
// invalid builds (wrong phase, no coins, other tower there, already level 2) return s unchanged
```

**Tests:** simulate 20 waves with an automatic typist; each tower; each kind; first-letter rule;
loss at 0 hearts; determinism.

**Verify:** Standard checks.
**Depends on:** F27

## [x] F29 – Belt Defense: game screen

**Goal:** Make it playable with the keyboard only.

**Files:** new `web/src/routes/DefensePage.tsx`,
`components/defense/{DefenseMap,Customer,TowerSpot,BuildBar,DefenseHud,DefenseResult,maps}.tsx`,
`hooks/useDefense.ts`; `routes/PlayPage.tsx`.

- Route `/defense`, Play card "Belt Defense". Map is an SVG `viewBox="0 0 1000 500"`; positions
  along a polyline by fraction of its length. Three layouts, chosen with a select:
  - Zigzag: `0,80 800,80 800,250 200,250 200,420 1000,420`
  - Spiral: `0,60 940,60 940,440 80,440 80,180 760,180 760,320 400,320`
  - River: `0,250 160,100 340,400 520,100 700,400 860,150 1000,250`
- Original SVG customers (cats, kids, grandmas; distinct per kind) with the word above them; typed
  letters coloured; the locked one outlined and drawn on top.
- `useDefense` steps at 20 times a second using real elapsed time, links `useTargetTyping` targets
  to customers, and calls `serveWord` on completion.
- BUILD phase uses a second target set with words `wasabi`, `soy`, `ginger`, `tea`, `ready`:
  typing a tower name arms it, then keys `1`–`6` place it (spots are numbered); typing `ready`
  starts the wave. Show costs and what the armed tower does. Escape disarms.
- Escape during a wave pauses; hidden tab pauses.
- HUD: hearts, coins, wave, next wave preview. Announce wave start, end and lost hearts.
- Reduced motion: positions update 4 times a second without transitions.
- Result: waves cleared, served, accuracy, "Play again"; post one `DEFENSE` result
  (`score = cleared`, `meta { served, flawless }`); `GameBoard` for DEFENSE.
- Stays smooth with 40 customers (memoise customer components).

**Tests:** build by typing then pressing a digit; `ready` starts; one result posted.

**Verify:** Standard checks; build check; reach wave 10 without a mouse.
**Depends on:** F28

## [x] F30 – Hungry Chef: rules and server

**Goal:** Co-op raid, server-authoritative.

**Files:** new `shared/src/coop.ts`, `shared/src/{types,events,constants}.ts`; new
`server/src/coop/{Raid,RaidManager,attacks,types}.ts`, `realtime/handlers/raid.ts`;
`realtime/{io,handlers,schemas}.ts`.

**Rules:** 1–6 players. Phases `LOBBY` → `FIGHT` → `WON` | `LOST`. Hearts 3 each. Boss health =
`sum(ratings clamped 15..150) * 5 * 2`. Time limit 6 minutes (then LOST). Tick every 250 ms. Boss
phase 2 at ≤ 66% health, phase 3 at ≤ 33%. Attack interval by phase: 14, 11, 9 s. Only one attack
at a time.

| Attack | From phase | What happens |
| ------ | ---------- | ------------ |
| SHIELD | 1 | one standing player gets a 5–8 letter word; deadline 6 s + 0.4 s per letter; miss → −1 heart |
| STEAM | 2 | every player's text fogs (level MIST) for 6 s |
| GRAB | 2 | one standing player is frozen; a different standing player must type a rescue word within 10 s, else the frozen one loses 1 heart. Skip if fewer than 2 standing |
| FEAST | 3 | each standing player gets 2 words; all must be typed within 12 s, else every standing player loses 1 heart |

- Damage: a player's completed word deals its length. Frozen or downed players deal none.
- At 0 hearts a player is downed. Any standing teammate may type that player's revive words (2);
  after both, the player returns with 1 heart. All players downed → LOST.
- `saves` = rescues completed; `revives` = final revive words typed.

**Types**

```ts
export interface RaidPlayer { playerId: string; displayName: string; sushi: SushiKind;
  isHost: boolean; connected: boolean; hearts: number; downed: boolean; frozen: boolean;
  damage: number; saves: number; revives: number; cosmetics?: Loadout }
export interface RaidTask { id: string; kind: 'SHIELD'|'RESCUE'|'FEAST'|'REVIVE';
  assignee: string | null; // playerId, or null = any other standing player
  target: string; word: string; endsAt: number | null }
export interface RaidSnapshot { raidId: string; code: string; status: 'LOBBY'|'FIGHT'|'WON'|'LOST';
  hp: number; maxHp: number; phase: 1|2|3; players: RaidPlayer[]; tasks: RaidTask[];
  steamUntil: number | null; endsAt: number | null; seed: number; you: string | null;
  serverNow: number }
```

**Word streams:** `raidWords(seed, playerIndex, chunkIndex, words): string` in `coop.ts` returns
about 200 characters of random words ending with a space, from
`mulberry32((seed + playerIndex * 1009 + chunkIndex) >>> 0)`. `playerIndex` is the position in
`players`.

**Events** (client): `raid:create` → `{ code }`; `raid:join { code }` → snapshot; `raid:start`
(host); `raid:word { raidId, length: 1..20 }` (no ack); `raid:task { raidId, taskId }` → null;
`raid:leave`; `raid:rematch` (host, after the end). Server: `raid:state (snapshot)`,
`raid:error { code, message }`. Reuse the `ROOM_*`, `NOT_HOST`, `BAD_STATE` codes and
`generateRoomCode`; raids have their own code map.

**Server**

- `Raid` takes a `RaidEmitter`, `now` and `rng`, and never imports Socket.IO. It sends
  `raid:state` on every change and at most 4 times a second for health.
- A task is completable only by its assignee (or any other standing player when `null`).
- Joining after the start → `ROOM_CLOSED` "That raid already started." unless reconnecting.
- Disconnect: keep the player 30 s (frozen), then remove them and their tasks. Remove an empty
  raid after 30 minutes idle, and a finished one with no connected player immediately.
- On the end, save one `RAID` `GameResult` per human (see F01 meta; `teamDowned` = anyone was ever
  downed) and run achievements.
- A socket is in one raid at most; joining leaves any other raid.

**Tests:** fake timers: every attack hit and missed, revive, win, loss, timeout, disconnect,
host rules, results saved.

**Verify:** Standard checks.
**Depends on:** F29

## [x] F31 – Hungry Chef: raid screen

**Goal:** The co-op experience.

**Files:** new `web/src/routes/{RaidPage,RaidLobbyPage}.tsx`,
`components/raid/{ChefBoss,TeamPanel,TaskList,RaidResult}.tsx`, `hooks/useRaidSession.ts`;
`router.tsx`, `routes/PlayPage.tsx`.

- `/raid` creates a raid and redirects to `/raid/:code`. Play card "Hungry Chef (co-op)" with a
  code box to join.
- `useRaidSession` follows `useRaceSession`: join on mount, **deferred leave** for StrictMode,
  rejoin on reconnect.
- Lobby: invite panel (give `InvitePanel` an optional `basePath` prop, default `'/r'`, and pass
  `'/raid'`), players, host "Start raid".
- Fight: original chef art with three expressions (reuse `BossBar`); team panel with hearts,
  states `Frozen`, `Down`; your word stream from `raidWords`, typed with `useTypingEngine` and
  extended with `append`; each commit sends `raid:word`.
- `TaskList`: tasks you can do appear as targets. When one is assigned to you, focus moves to a
  `ShieldPrompt`; rescue and revive tasks are opened with `Escape` then the shown number, and the
  focus returns to your text afterwards. Announce tasks aimed at you assertively.
- Steam applies fog level MIST to your text until `steamUntil`.
- Emote bar works (extend the emote handler to raids).
- Unsupported on spectator devices: show `SpectatorBanner`.
- Result: win or loss, table of damage, saves, revives; host "Fight again".

**Tests:** with the fake socket: task focus and send, steam, result table, leave on unmount.

**Verify:** Standard checks; build check; win and lose a raid with 3 browser windows.
**Depends on:** F30

## [x] F32 – Sushi Run: rules

**Goal:** A seeded roguelike, as a pure reducer.

**Files:** new `shared/src/run/{types,map,relics,events,reducer,index}.ts`.

**Structure:** 3 acts, 7 floors each. Floors 1–6 have 2 or 3 nodes; floor 7 is one `BOSS`. Node
`i` on a floor connects to nodes `i-1`, `i`, `i+1` that exist on the next floor (all connect to the
boss). Floor 1 is all `RACE`; floor 6 all `TEA`; other nodes drawn by weight: RACE 35, FOG 15,
SUDDEN 10, DEFENSE 10, ELITE 10, SHOP 10, MYSTERY 10. Same seed gives the same map.

**Player:** freshness 100 (max 100), coins 0, relics list, status `ACTIVE` | `WON` | `LOST`.

**Goal speed:** `rating * actMult * relic target multipliers`, `actMult` = 0.85, 0.95, 1.05;
ELITE and BOSS add 0.05. `rating` clamped 15–150.

**Encounters** (described by `encounterFor(state)`, so screens only render them)

| Node | Encounter | Win |
| ---- | --------- | --- |
| RACE | one passage against a pacer at goal speed | finish first |
| FOG | passage in fog (MIST, FOG, WHITEOUT by act) | finish within `length / (goal*5) * 60000 * 1.3` ms |
| SUDDEN | passage, sudden death | finish; a mistake loses (unless forgiven) |
| ELITE | race in MIST fog against a pacer at goal speed | finish first |
| DEFENSE | 3 waves of Belt Defense (`firstWave = act * 2 - 1`) | 5 or more hearts left |
| BOSS | boss fight (`createBoss` with goal speed as rating); acts 1–2 items are two random letters, act 3 your weak items | boss defeated |

**Results:** `applyResult(state, { won, mistakes })`. Loss: freshness −25 (ELITE −35, BOSS −40).
Win: freshness −min(mistakes, 10); coins +20 (ELITE +40, BOSS +60). After a won ELITE or BOSS,
offer 3 random unowned relics. At 0 freshness → `LOST`. After the act 3 boss is **won** → `WON`.
A lost boss with freshness left may be retried.

**Relics** (effects are data fields the reducer applies)

| id | name | effect |
| -- | ---- | ------ |
| golden-chopsticks | Golden Chopsticks | first mistake in each node is forgiven |
| bamboo-mat | Bamboo Mat | +8 freshness after a win with 0 mistakes |
| rice-cooker | Rice Cooker | max freshness +25, and heal 25 now |
| sharp-knife | Sharp Knife | boss health −15% |
| lucky-cat | Lucky Cat | coins +50% |
| green-tea | Green Tea | tea breaks heal 20 more |
| calm-stone | Calm Stone | goal speed −5% |
| iron-wok | Iron Wok | loss damage −20% |
| fog-lamp | Fog Lamp | fog is one level lighter (MIST stays MIST) |
| shield-charm | Shield Charm | boss shield deadlines +30% |
| ginger-root | Ginger Root | defense starts with +4 hearts |
| coupon-book | Coupon Book | shop prices −25% |
| cursed-wasabi | Cursed Wasabi (curse) | coins ×2, goal speed +8% |
| leaky-bottle | Leaky Soy Bottle (curse) | −3 freshness entering each node |
| heavy-plate | Heavy Plate (curse) | max freshness −20 |
| loud-neighbour | Loud Neighbour (curse) | fog is one level heavier |

Curses are never offered as relic rewards.

**Shop:** one random unowned relic (60), heal 30 (30), remove one curse (40). Each once per visit.
**Tea:** heal 30. **Mystery** (pick one of 4 by rng, each with two choices):

| Event | Choice A | Choice B |
| ----- | -------- | -------- |
| Mystery box | gain a random curse and 80 coins | leave |
| Old chef | lose 15 freshness, gain a random relic | gain 20 coins |
| Spilled sauce | pay 25 coins, heal 20 | lose 10 freshness |
| Fortune roll | 50%: +60 coins, 50%: −20 freshness | heal 10 |

```ts
export function createRun(seed: number, rating: number): RunState;
export function reduceRun(s: RunState, a: RunAction): RunState;
// actions: choose-node, apply-result, pick-relic (id|null), buy, leave-shop, rest,
//          mystery-choice, abandon.  Invalid actions return s unchanged.
export function encounterFor(s: RunState): Encounter | null;
```

**Tests:** map connectivity for 200 seeds; every relic effect; shop; mystery; scripted win and loss.

**Verify:** Standard checks.
**Depends on:** F31

## [x] F33 – Sushi Run: saving

**Goal:** Runs survive closing the browser.

**Files:** schema + migration `runs`; new `server/src/http/routes/run.ts`; new
`web/src/lib/runStore.ts`; `auth/claimGuest.ts` callers on the web (signup upload).

```prisma
model SavedRun {
  userId    String   @id
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  state     String
  updatedAt DateTime @updatedAt
}
```

- `GET /api/run` → `{ run: RunState | null }`; `POST /api/run` `{ run }` (accounts; check the shape
  with `parseRunState` in shared, 32 kB limit); `POST /api/run/clear`.
- Guests use localStorage `sr.run`; upload once after signup.
- Daily seed: `dailyRunSeed(day)` = the F04 hash of `'run:' + day`.
- `runStore` offers `load`, `save`, `clear`. A stored run with an unknown version is discarded
  (`RunState.version = 1`).

**Tests:** round trip; invalid state rejected; guest storage; upload.

**Verify:** Standard checks.
**Depends on:** F32

## [x] F34 – Sushi Run: screens

**Goal:** Play the campaign.

**Files:** new `web/src/routes/run/{RunPage,RunMap,RunEncounter,RunShop,RunEvent,RunSummary}.tsx`,
`components/run/*`; wrap the typed encounters (`useSoloRun` + `SoloStage`), the boss and the
defense play areas in components that take an encounter description and call
`onDone({ won, mistakes })`; `modes/registry.ts`.

- `/run`: "Continue run", "New run", "Today's run" (daily seed).
- Map: floors as rows of buttons; only reachable nodes enabled; each labelled with floor and kind;
  arrow keys move between them. Show freshness, coins and relics (with descriptions).
- Encounters reuse `PassageText`/`TypingInput`, the boss pieces and the defense map. The pacer is a
  second belt lane moving at goal speed.
- Forgiveness (Golden Chopsticks) means the first sudden-death mistake does not end the node.
- Save after every action. Leaving during an encounter counts as a loss on return.
- Summary: win or loss, path taken, relics, seed with "Copy seed" and "Retry this seed"; post one
  `RUN` result (`meta { act, floor, seed }`).
- Typing history is saved after typed encounters.

**Tests:** only reachable nodes clickable; an encounter result updates freshness; resume after
reload; one summary result.

**Verify:** Standard checks; build check; play one full run.
**Depends on:** F33

## [x] F35 – Release 2.0

**Goal:** Everything holds together and is documented.

**Files:** `README.md`, `docs/images/*`, `modes/registry.ts`, new `scripts/load-test.mjs`.

- Play page: check every mode is listed under the right group.
- Keyboard-only pass over every new page; reduced-motion pass; every world on every new page;
  fix what you find.
- `scripts/load-test.mjs` (uses `socket.io-client`): 10 raid rooms of 6 bots sending words and
  completing tasks for 3 minutes against a running server; prints errors and the server's response
  time to `time:sync`. Expect no errors and under 200 ms.
- README: describe every mode and the admin, studio and theme tools; update screenshots (the
  approach in [reference/shots.mjs.txt](reference/shots.mjs.txt): demo database, Playwright with
  installed Edge).
- Run `npm run package:offline` and `verify.mjs`.
- Upgrade test: copy a database from before wave 2, run `npm run db:deploy`, check old accounts,
  results and the leaderboard.

**Verify:** Standard checks; build check; all of the above, reporting anything not tested.
**Depends on:** F34
