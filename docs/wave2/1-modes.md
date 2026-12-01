# Phase 1 – Foundations and quick modes (F01–F06)

## Before you start

Rules used throughout wave 2:

- A **ranked** result counts toward WPM statistics (profile speeds, leaderboard, bot pacing).
  Prose with no fog is ranked. Fog and code are not. Sudden Death finishes are ranked.
- Non-race games store one `GameResult` row per finished game. The meaning of `score` and `meta`
  for each game is fixed in F01 and relied on by achievements (F24). Do not change it.

## [x] F01 – Table rules, ranked results and game results (foundation)

**Goal:** Make race behaviour configurable and add storage for new games. Nothing visible changes.

**Files:** `packages/shared/src/{types,constants,events,index,racer}.ts`, new
`shared/src/rules.ts`, new `shared/src/games.ts`; `apps/server/prisma/schema.prisma` + migration
`wave2_rules`; `server/src/race/{Race,raceOutput,rooms,persist}.ts`, new `race/hooksFor.ts`;
`server/src/results/recorder.ts`; `server/src/realtime/{handlers/rooms,schemas}.ts`;
`server/src/stats/{profile,leaderboard,ratings}.ts`; new `server/src/http/routes/games.ts`;
`server/src/auth/claimGuest.ts`; `server/src/http/routes/practice.ts`.

**Shared contracts**

```ts
// types.ts
export type FogLevel = 'MIST' | 'FOG' | 'WHITEOUT';
export interface RaceRules {
  suddenDeath: boolean;
  fog: FogLevel | null;
}
export type TextKind = 'prose' | 'code';
export type GameKind =
  'ENDLESS' | 'SUDDEN_DEATH' | 'SENSEI' | 'BOSS' | 'DEFENSE' | 'RAID' | 'RUN';
// add to RaceSnapshot:            rules: RaceRules;

// rules.ts
export const DEFAULT_RULES: RaceRules = { suddenDeath: false, fog: null };
export function encodeRules(r: RaceRules): string; // '', 'SD', 'FOG:MIST', 'SD,FOG:WHITEOUT'
export function decodeRules(s: string): RaceRules; // unknown parts are ignored
export function isRanked(rules: RaceRules, textKind: TextKind): boolean;
// true only when textKind === 'prose' && rules.fog === null

// games.ts — exact meanings, with a type guard `parseGameResult(unknown)`
export interface GameMeta {
  ENDLESS: { chars: number };                       // score = whole seconds survived
  SUDDEN_DEATH: Record<string, never>;              // score = clean passages in a row
  SENSEI: { items: string[] };                      // score = drill WPM, rounded
  BOSS: { hearts: number; items: string[] };        // score = 1 win, 0 loss
  DEFENSE: { served: number; flawless: boolean };   // score = highest wave cleared
  RAID: { damage: number; saves: number; revives: number; downed: boolean; teamDowned: boolean };
                                                    // score = 1 win, 0 loss
  RUN: { act: number; floor: number; seed: number }; // score = 1 win, 0 loss
}
```

`events.ts`: add `'room:setRules': (p: RaceRules, ack: Ack<null>) => void;`

**Database**

```prisma
// add to RaceResult
rules    String  @default("")
ranked   Boolean @default(true)

model GameResult {
  id         String   @id @default(cuid())
  userId     String?
  user       User?    @relation(fields: [userId], references: [id], onDelete: SetNull)
  guestId    String?
  game       String
  score      Int
  durationMs Int
  meta       String   @default("{}")
  createdAt  DateTime @default(now())

  @@index([game, score])
  @@index([userId, game, createdAt])
  @@index([guestId])
}
// add to User: gameResults GameResult[]
```

**Behaviour**

1. `hooksFor(rules: RaceRules): RaceRule[]` returns the hooks for a rule set (empty for now; see
   P05). Existing tests pass unedited apart from adding `rules` to hand-built snapshots.
2. `Race.rules: RaceRules` starts as a copy of `DEFAULT_RULES`. `Race.setRules(rules)`: only
   PRIVATE and WAITING, else `GameError('BAD_STATE', 'The race already started')`; sets
   `hooks = hooksFor(rules)`; broadcasts.
3. `Rooms.setRules(identity, socketId, rules)` uses the existing `hostedLobby` check. Zod:
   `{ suddenDeath: boolean, fog: 'MIST'|'FOG'|'WHITEOUT'|null }`. Rematch keeps the rules.
4. `ResultRow` (P04) gains `rules` and `ranked`. `saveRaceResults` fills them with
   `encodeRules(race.rules)` and `isRanked(race.rules, 'prose')`.
5. Profile: `races`, `wins`, `practiceRaces` and `recent` count all results.
   `avgWpmAll`, `avgWpmLast10`, `bestWpm`, `avgAccuracy` and `chart` use only `ranked` ones.
   Leaderboard and ratings queries add `ranked: true`.
6. `POST /api/practice/results` accepts optional `rules` (string, default `''`) and stores it with
   the matching `ranked` value.
7. `games.ts` routes:
   - `POST /api/games/results` body `{ game, score: int 0..1e9, durationMs: int 0..1e8, meta }`,
     `meta` validated per game and stored as JSON text → `201 { id, unlocked: [] }`.
     (`unlocked` is filled by F24.)
   - `GET /api/games/:game/board` → `{ rows: GameBoardRow[], you: GameBoardRow | null }`, each
     user's best score (ties: shorter `durationMs`), top `LEADERBOARD_SIZE`, accounts only.
     `GameBoardRow = { rank, username, sushi, score, durationMs, createdAt }` (add to `types.ts`).
     Unknown game → 404.
8. `claimGuest` also moves `GameResult` rows (`guestId` → `userId`).

**Tests:** encode/decode round trip for all 8 combinations; `isRanked`; host-only and
lobby-only `room:setRules`; profile ignores an unranked result for speeds but counts the race;
board keeps one row per user; claim moves game results.

**Verify:** Standard checks; build check; a private race between two browser windows still works.
**Depends on:** P08

## [x] F02 – Sudden Death

**Goal:** One wrong key and you're out, in private rooms and in practice.

**Files:** `shared/src/{types,events,constants,racer}.ts`; `server/src/race/{Race,Bot,types,
hooksFor}.ts`, new `race/suddenDeath.ts`, `realtime/{handlers/race,schemas}.ts`,
`race/RaceManager.ts`; `web/src/hooks/{useRaceSession,usePracticeSession,useSoloRun}.ts`,
`routes/{PracticePage,RoomPage}.tsx`,
`components/race/{HostControls,Lane,ResultsTable,RaceView}.tsx`, `components/ui/Badge.tsx`.

**Contracts**

- `RacerDTO.eliminated: boolean` (also on `RacerState` and in the tick payload).
- Event `'race:eliminate': (p: EliminatePayload, ack: Ack<null>) => void;`
  `EliminatePayload = { raceId, progressChars, totalKeystrokes, correctKeystrokes }`.
- Constants `SUDDEN_DEATH_BOT_FAIL_CHANCE = 0.35`, `SUDDEN_DEATH_BOT_FAIL_MIN = 0.15`,
  `SUDDEN_DEATH_BOT_FAIL_MAX = 0.95`.

**Server**

- `Race.handleEliminate(racerId, p)`: requires `rules.suddenDeath`, status RACING, racer RACING
  and matching `raceId`, else `GameError('BAD_STATE', 'Not racing')`. Set `progressChars`
  (clamped to `L - 1`), `accuracy`, mark DNF, set `eliminated`, broadcast, `checkEnd()`.
- `suddenDeath.ts` is a `RaceRule`, returned by `hooksFor` when the rule is on. `onGo` gives each
  bot `failAtChars`: with the chance above, a random point between the min and max fraction of
  `L`, else `null`. `onBotProgress` eliminates a bot that reaches it (at that position) and
  returns true. `onRoundReset` clears `eliminated` and `failAtChars`.

**Client**

- Rooms: `HostControls` gets a fieldset "Table rules" with checkbox "Sudden Death" and hint
  "One wrong key and you're out.". Host changes emit `room:setRules`; add `setRules` to
  `RaceSession`. Guests see the line `Rules: Sudden Death`.
- In `useRaceSession`: when `snapshot.rules.suddenDeath` and `engine.state.lastEvent` becomes
  `'error-start'`, send `race:eliminate` once per round and lock the input.
- Eliminated racers show a badge `EATEN` instead of DNF (new Badge variant `eaten`); the typing
  panel's finished slot says `Eaten! You made it {pct}% of the way.`
- Practice: `PracticePage` gets `Tabs` "Classic" and "Sudden Death", kept in the query
  (`?mode=sudden`). In sudden mode the first mistake calls the solo run's `fail()` and shows
  `Eaten! Streak: {n}. Best: {best}.` with button "Try again (Enter)", which loads a new passage.
  A clean finish adds 1 to the streak and Enter continues. Store `sr.suddenStreak` and
  `sr.suddenBest` in localStorage. When a streak above 0 ends, post a `SUDDEN_DEATH` game result.
  Clean finishes are still saved as practice results with `rules: 'SD'`.

**Tests:** server elimination, wrong state, bot failure with a seeded rng, race ends when all
humans are out; client sends the event once; practice streak up and reset.

**Verify:** Standard checks; two windows: one mistake eliminates only that player.
**Depends on:** F01

## [x] F03 – Fog of Rice

**Goal:** Text disappears and you type from memory.

**Files:** new `web/src/lib/fog.ts`; `components/race/{PassageText,TypingPanel,RaceView,
HostControls}.tsx`, `routes/PracticePage.tsx`, `shared/src/constants.ts`.

**Rules** (`FOG_MIST_AHEAD = 3`, `FOG_WHITEOUT_PREVIEW_MS = 5000`)

```ts
export function isWordHidden(
  level: FogLevel,
  wordIndex: number,    // index of the word in the passage
  currentIndex: number, // index of the word being typed
  msSinceGo: number | null, // null before GO
): boolean;
```

| Level | Before GO | After GO, words not yet typed |
| ----- | --------- | ----------------------------- |
| MIST | all hidden | visible up to `currentIndex + 3` |
| FOG | all hidden | only the current word visible |
| WHITEOUT | all hidden | all visible for 5000 ms, then all hidden |

- Words already typed are always visible. Characters typed wrongly are always visible.
- `PassageText` takes `fog?: { level: FogLevel; msSinceGo: number | null }`. A hidden character
  keeps its width: transparent text with a dotted bottom border in `--sr-text-muted`. The caret
  stays. Fade with a 300 ms colour transition (global reduced-motion rules already remove it).
- Keep the existing screen-reader text and "Next word" announcement unchanged.
- After finishing, nothing is hidden.
- Rooms: "Table rules" gets a select labelled "Fog of Rice": `Off`, `Mist`, `Fog`, `Whiteout`.
  The rules line reads e.g. `Rules: Sudden Death · Fog (Mist)`.
- Practice: third tab "Fog of Rice" (`?mode=fog&fog=mist|fog|whiteout`) with the same levels.
  Save results with the matching `rules`, so they are unranked.

**Tests:** the table above as unit tests, including the 5000 ms boundary; typed words stay
visible; room select emits the rules.

**Verify:** Standard checks; manual: Whiteout hides everything 5 s after GO.
**Depends on:** F02

## [x] F04 – Daily Special

**Goal:** One shared passage per day, one attempt each.

**Files:** schema + migration `daily`; new `shared/src/daily.ts`; new `server/src/daily/daily.ts`,
`http/routes/daily.ts`; `auth/claimGuest.ts`; new `web/src/routes/DailyPage.tsx`,
`components/daily/DailyCard.tsx`, `routes/HomePage.tsx`, `modes/registry.ts`.

**Database**

```prisma
model DailySpecial {
  date      String   @id          // YYYY-MM-DD, server local time
  passageId String
  passage   Passage  @relation(fields: [passageId], references: [id])
  createdAt DateTime @default(now())
}
model DailyAttempt {
  id          String    @id @default(cuid())
  date        String
  identityKey String                // "u:<id>" or "g:<id>" (auth/identity.identityKey)
  userId      String?
  startedAt   DateTime  @default(now())
  finishedAt  DateTime?
  wpm         Float?
  accuracy    Float?
  durationMs  Int?

  @@unique([date, identityKey])
  @@index([date, wpm])
}
// add to Passage: dailies DailySpecial[]
```

**Rules**

- `localDay(now: Date): string` and `previousDay(day: string): string` use local time.
- `pickDaily(day, sortedIds)`: FNV-1a 32-bit hash of `day`, modulo the count. The pool is active
  passages sorted by id. The first request of a day creates the `DailySpecial` row (upsert, so two
  requests cannot create two).
- `streak(finishedDays, today)`: consecutive finished days ending today, or ending yesterday if
  today is not finished yet.

**API** (new error code `ALREADY_PLAYED`)

| Route | Response |
| ----- | -------- |
| `GET /api/daily` | `{ date, status: 'none'\|'started'\|'finished', result: { wpm, accuracy, durationMs, rank } \| null, streak, resetsAt }` (`resetsAt` = epoch ms of next local midnight). Never includes the text. |
| `POST /api/daily/start` | `{ date, passage: PassageDTO }`. A second start → 409 `ALREADY_PLAYED`, "You already played today's special." |
| `POST /api/daily/finish` body `{ durationMs, totalKeystrokes, correctKeystrokes }` (same limits as practice) | `{ result, rank, streak, unlocked: [] }`. Applies to the newest unfinished attempt from today or yesterday; none → 409 `BAD_STATE`. |
| `GET /api/daily/board?day=today\|yesterday` | `{ date, rows: [{ rank, username, sushi, wpm, accuracy }], you }`, accounts only, fastest first |

`claimGuest`: rename the guest's attempts to `u:<id>` and set `userId`; if the account already has
an attempt that day, leave the guest row unchanged.

**Web**

- `/daily`: before starting, show "You get one try. Leaving counts." and "Start today's special".
  Then `useSoloRun` (3 s countdown) with `SoloStage`, then result, rank, streak (`{n}-day streak`) and the board with tabs "Today" and "Yesterday".
  While typing, warn on tab close (`beforeunload`). A `started` attempt shows
  "Today's try is used up (DNF)."
- Add "Daily Special" to `MODES` (group solo).
- Home gets `DailyCard`: "Daily Special" with `Not played yet`, `Rank #{n} · {wpm} WPM` or
  `Try used up`, and `Next in {h}h {m}m`.

**Tests:** hash is stable; midnight rollover with fake timers; second start refused; finish after
midnight; streak cases; claim keeps one attempt per day.

**Verify:** Standard checks; manual: play, reload, confirm you cannot play again.
**Depends on:** F01

## [x] F05 – Growing text and target typing (foundation)

**Goal:** Two engines that later games use.

**Files:** `shared/src/{engine,constants,index}.ts`, new `shared/src/{stream,targets,words}.ts`;
new `server/src/http/routes/text.ts`; `web/src/hooks/useTypingEngine.ts`, new
`web/src/hooks/useTargetTyping.ts`, new `components/race/TargetInput.tsx`.

**Growing text**

- `appendText(s: EngineState, more: string): EngineState` returns `{ ...s, text: s.text + more,
  finished: false }`. Callers always pass chunks that **end with a space**.
- `useTypingEngine` gains `append(more: string)`. **Fix needed:** today the hook resets whenever
  `state.text !== text`, which would wipe appended text. Keep the previous `text` argument in a
  ref and reset only when the **argument** changes:

  ```ts
  const textArg = useRef(text);
  if (textArg.current !== text) { textArg.current = text; /* reset as today */ }
  ```

- `stream.ts`: `splitSentences(passages: string[]): string[]` (split after `.`, `!` or `?`
  followed by a space; keep lengths 20–200) and
  `buildChunk(sentences, seed, index, minChars): string`: shuffle with
  `mulberry32((seed + index * 7919) >>> 0)`, join with single spaces until `minChars`, end with one
  space. Same inputs give the same chunk.
- `GET /api/text/chunk?seed=<uint32>&index=<0..100000>` → `{ chunk }` using active passages and
  `TEXT_CHUNK_MIN_CHARS = 600`.
- `TEXT_REFILL_BELOW = 200`: clients fetch the next chunk when fewer characters remain.

**Target typing** (`targets.ts`)

```ts
export interface Target { id: string; word: string; typed: number }
export interface TargetState {
  targets: Target[];
  lockedId: string | null;
  totalKeystrokes: number;
  correctKeystrokes: number;
  lastEvent: 'none' | 'lock' | 'hit' | 'miss' | 'complete' | 'release';
  completedId: string | null;
}
export type TargetAction =
  | { type: 'add'; target: { id: string; word: string } }
  | { type: 'remove'; id: string }
  | { type: 'insert'; char: string }
  | { type: 'release' };
export function createTargets(): TargetState;
export function reduceTargets(s: TargetState, a: TargetAction): TargetState;
export function pickWord(rng: Rng, pool: readonly string[], taken: ReadonlySet<string>): string | null;
```

- No lock: a character equal to some word's first letter locks it (`typed = 1`), else `miss`.
- Locked: the next character advances; a wrong one is a `miss` and changes nothing else.
- Completing a word removes it, sets `completedId` and unlocks. One-letter words complete at once.
- `release` sets `typed` to 0 and unlocks. Matching is case sensitive.
- `pickWord` returns a word whose first letter is not in `taken`, or `null`.
- `TargetInput`: an always-empty text input (`aria-label="Type a word"`) with a native
  `beforeinput` listener sending `insert` per character; Backspace or Escape send `release`.

**Word list** (`words.ts`): `export const WORDS: readonly string[]` — write at least 500 common
English words yourself, lowercase `a–z`, 2–10 letters, unique. A test checks the count,
uniqueness, characters, that every letter occurs in at least 3 words, and that lengths 2–4, 5–6
and 7–10 each start with at least 15 different letters.

**Tests:** append never finishes early; the hook keeps progress after `append` and still resets on
a new text; every target rule; same seed same chunk.

**Verify:** Standard checks.
**Depends on:** F01

## [x] F06 – Endless Belt

**Goal:** Survival typing; the chef's chopsticks keep getting faster.

**Files:** new `shared/src/endless.ts`, constants; new `web/src/routes/EndlessPage.tsx`,
`components/endless/{EndlessBelt,GameOver}.tsx`, `components/games/GameBoard.tsx`,
`hooks/useEndless.ts`; `modes/registry.ts`.

**Constants:** `ENDLESS_START_WPM = 15`, `ENDLESS_RAMP_WPM_PER_S = 0.5`, `ENDLESS_MAX_WPM = 200`,
`ENDLESS_HEAD_START = 40`, `ENDLESS_MAX_GAP = 120`, `ENDLESS_TICK_MS = 100`.

**Rules**

```ts
export interface ChaserState { elapsedMs: number; chaser: number; over: boolean }
export const startChaser = (): ChaserState => ({ elapsedMs: 0, chaser: -40, over: false });
export function chaserWpm(elapsedMs: number): number; // min(200, 15 + 0.5 * seconds)
export function stepChaser(s: ChaserState, dtMs: number, progress: number): ChaserState;
// elapsed += dt; chaser += chaserWpm(elapsed) * 5 * dt / 60000;
// chaser = max(chaser, progress - 120); over = chaser >= progress. No change once over.
```

**Web (`/endless`)**

- "Start" → 3 s countdown. Text comes from `/api/text/chunk` (random seed, index rising), refilled
  per F05. Use `useTypingEngine` with `PassageText` and `TypingInput`.
- Step the chaser every tick using real elapsed time from `performance.now()`.
  When the tab is hidden, pause; on return run a 3 s countdown before resuming.
- `EndlessBelt`: chopsticks at the left, your sushi at `gap / 120` of the belt width. Belt
  animation duration is `2.4s * 15 / chaserWpm`. Show `Chef speed {n} WPM` and the time.
  Every 20 s announce `Faster!` in a polite live region.
- Reduced motion: replace the belt with a labelled `<meter>` "Lead over the chopsticks".
- Game over: `The chef caught you!`, time survived, characters, average WPM, the typing report
  (`SpeedHeatmap`, `SpeedGraph`, `KeyboardHeatmap`), personal best, "Run again (Enter)" and
  `GameBoard` for `ENDLESS` (columns rank, racer, time). Post the game result once.
- Add the Play card "Endless Belt".

**Tests:** speed at 0, 30, 120, 180 s and the cap (15, 30, 75, 105, 200); an idle player is caught
between 20 and 35 s; a fast typist's lead never exceeds 120; one result posted per run.

**Verify:** Standard checks; build check; manual run until caught.
**Depends on:** F05
