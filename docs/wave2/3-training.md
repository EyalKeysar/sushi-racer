# Phase 3 – Training (F15–F20)

## Before you start

- An **item** is one key (`"q"`) or one letter pair (`"th"`), always lowercase.
- Only totals are stored, never a record of individual keystrokes.

## [x] F15 – Typing history

**Goal:** Remember how each key and pair goes, per account (per browser for guests).

**Files:** new `shared/src/keyStats.ts`; schema + migration `keystats`; new
`server/src/http/routes/keystats.ts`; `web/src/lib/typingAnalysis.ts`, new `lib/keyStore.ts`;
`hooks/{useTypingEngine,useRaceSession,usePracticeSession,useEndless}.ts`, the daily page;
`context/IdentityContext.tsx`; `routes/ProfilePage.tsx`.

**Contracts**

```ts
export interface KeyAggregate {
  item: string; attempts: number; errors: number; totalMs: number; samples: number;
}
export const KEYSTAT_CAP = 500;
export const KEYSTAT_DECAY = 0.9;
export const KEYSTAT_MAX_GAP_MS = 2000;
export function mergeStat(old: KeyAggregate | null, add: KeyAggregate): KeyAggregate;
// add the four numbers; while attempts > 500 multiply all four by 0.9
```

```prisma
model KeyStat {
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  item      String
  attempts  Float
  errors    Float
  totalMs   Float
  samples   Float
  updatedAt DateTime @updatedAt

  @@id([userId, item])
}
```

**Collecting**

- `TypingRecording` gains `pairs: Map<string, { attempts: number; errors: number }>`. In
  `useTypingEngine`, where an attempt is recorded, also record the pair
  `(previous passage character + expected).toLowerCase()` when neither is a space or newline.
- `aggregateTyping(text, recording): KeyAggregate[]`: attempts and errors from the maps
  (lowercase-merged); time for position `i > 0` is `reachedAt[i] - reachedAt[i-1]`, used only when
  finite, above 0 and at most 2000, added to key `text[i]` and to the pair ending at `i`.
- Call `keyStore.save(items)` once per finished game: race, practice, daily, endless game over,
  and a sudden-death or eliminated run.

**Storage**

| Route | Behaviour |
| ----- | --------- |
| `POST /api/keystats` `{ items: [...] }` (max 600, item 1–2 chars) | accounts: merge in one transaction; guests: 401 `UNAUTHENTICATED` |
| `GET /api/keystats` | `{ items }` |
| `POST /api/keystats/clear` | delete all of yours |

`keyStore` hides the difference: accounts use the API; guests keep the same shape in localStorage
`sr.keyStats` using `mergeStat`. After signup, upload the local data once, then remove it.
Your own profile gets "Delete my typing history" with confirmation.

**Tests:** merge and decay; gap filtering; pairs skip spaces; guest storage; upload on signup.

**Verify:** Standard checks.
**Depends on:** F14

## [x] F16 – Sensei: rules

**Goal:** Find weaknesses and write drills.

**Files:** new `shared/src/coach.ts`.

```ts
export interface Weakness {
  item: string; score: number; errorPct: number; avgMs: number; slowFactor: number;
  reason: 'errors' | 'speed';
}
export const COACH_MIN_ATTEMPTS = 20;
export const COACH_MIN_SCORE = 5;
export const COACH_MAX_ITEMS = 5;
export const COACH_PLACEMENT_KEYS = 10;
export const DRILL_MS = 60_000;
export function needsPlacement(items: KeyAggregate[]): boolean;
export function weaknesses(items: KeyAggregate[]): Weakness[];
export function advice(w: Weakness): string;
export function buildDrill(rng: Rng, targets: string[], words: readonly string[], minChars: number): string;
export function placementText(rng: Rng, words: readonly string[], minChars: number): string;
```

- `needsPlacement`: fewer than 10 single keys with at least 20 attempts.
- Median speed = median of `totalMs / samples` over single keys with at least 10 samples.
- Only items with at least 20 attempts and 10 samples are judged. `errorPct = errors / attempts *
  100`, `slowFactor = avgMs / median`,
  `score = errorPct * 2 + max(0, slowFactor - 1) * 50`. Keep scores above 5, highest first, at
  most 5. `reason` is whichever term is larger.
- Advice text: errors → `You miss "{item}" {pct}% of the time. Slow down just before it.`
  speed → `"{item}" takes you {x}× your usual time. Drill it until it flows.`
- `buildDrill`: words separated by spaces, ending with a space, at least `minChars`; at least 60%
  contain a target item; never the same word twice in a row. If no word contains a target, use any.
- `placementText`: the same shape, choosing words so all 26 letters appear when possible.

**Tests:** each threshold; order; 60% share over many seeds; same seed same drill.

**Verify:** Standard checks.
**Depends on:** F15

## [x] F17 – Sensei: dojo screen

**Goal:** The coach players see.

**Files:** new `web/src/routes/SenseiPage.tsx`,
`components/sensei/{SenseiAvatar,WeaknessReport,Drill}.tsx`; `routes/PlayPage.tsx`.

- Route `/sensei`, Play card "Sensei's Dojo".
- `SenseiAvatar`: original SVG (a tamago piece with a headband), moods `calm`, `watching`,
  `proud`. Short lines, written by you, for greeting, placement, report and drill end.
- Placement (when needed): a 2-minute drill from `placementText`, growing with `append`.
- Report: table of weaknesses (item, error %, speed factor, advice). If none:
  `No clear weak spots. Impressive.` and a drill over random items.
- Drill: 60 s from `buildDrill` targeting the listed items, growing text, countdown timer, then a
  before/after table of each target's error % and average time **for this drill compared with the
  stored values**. Save the typing history, then post a `SENSEI` result
  (`score` = rounded WPM, `meta.items` = targets).
- `{n} lessons completed` comes from your `SENSEI` results: add
  `GET /api/games/:game/mine` → `{ count, best }` for accounts and guests.

**Tests:** placement shown for a new player; report rows; drill ends at 60 s with fake timers and
posts one result.

**Verify:** Standard checks; build check; complete a placement and a drill.
**Depends on:** F16

## [x] F18 – Finger X-ray

**Goal:** Show which finger slows you down.

**Files:** new `shared/src/fingers.ts`; new
`web/src/components/xray/{Hands,FingerReport,FingerReplay}.tsx`; `TypingPanel.tsx`,
`routes/{PracticePage,SenseiPage}.tsx`.

- `Finger = 'LP'|'LR'|'LM'|'LI'|'LT'|'RT'|'RI'|'RM'|'RR'|'RP'` (left/right, pinky, ring, middle,
  index, thumb). QWERTY only. Input is the unshifted key name from `keyFor`.

| Finger | Keys |
| ------ | ---- |
| LP | `` ` `` 1 q a z |
| LR | 2 w s x |
| LM | 3 e d c |
| LI | 4 5 r t f g v b |
| RI | 6 7 y u h j n m |
| RM | 8 i k , |
| RR | 9 o l . |
| RP | 0 - = p [ ] \\ ; ' / |
| RT | space |

- `fingerStats(items: KeyAggregate[], keyOf)` → per finger `{ attempts, errorPct, avgMs }`.
- `Hands`: two original SVG hands, one shape per finger, each with an accessible name such as
  `Left index: 4% errors, 180 ms`. Fill mixes `--sr-error` and `--sr-success` by speed (use
  `color-mix`), and the error % is printed beside it.
- Under the keyboard heatmap add `Tabs` "Keys" and "Fingers".
- `FingerReplay`: plays the finished text using `reachedAt`, lighting each finger; Play/Pause and
  speeds 0.5×, 1×, 2×. Reduced motion: step buttons only.
- Practice checkbox "Finger guide" (`sr.fingerGuide`): highlights the finger for the next
  character; for shifted characters also the opposite pinky.
- Show the note: `Assumes standard touch typing. The browser can't see which finger you used.`

**Tests:** every printable ASCII character, space and newline maps to a finger (newline → RP);
stats sum correctly; guide highlights the right finger for `A` (LP and RP).

**Verify:** Standard checks.
**Depends on:** F15, F13

## [x] F19 – Boss fight rules

**Goal:** A reusable solo boss simulation.

**Files:** new `shared/src/boss.ts`.

**Constants:** `BOSS_HEARTS = 3`, `BOSS_TARGET_MINUTES = 1.5`, `BOSS_WEAK_MULTIPLIER = 2`,
`BOSS_ATTACK_EVERY_MS = [12000, 10000, 8000]` (by phase), `BOSS_SHIELD_SLACK = 2.5`,
`BOSS_SHIELD_MIN_MS = 3000`, `BOSS_NAMES = ['Kraken', 'Oni', 'Tanuki', 'Dragon']`.

```ts
export interface BossState {
  seed: number; draws: number;          // rng for draw n = mulberry32(seed + draws)
  name: string; items: string[]; rating: number;
  hp: number; maxHp: number; hearts: number; phase: 1 | 2 | 3;
  elapsedMs: number; nextAttackAt: number;
  attack: { id: number; word: string; endsAt: number } | null;
  status: 'FIGHT' | 'WON' | 'LOST';
}
export function createBoss(opts: {
  seed: number; rating: number; items: string[];
  hpMult?: number;     // default 1, multiplies maxHp
  shieldMult?: number; // default 1, multiplies shield time (keep it in the state)
}): BossState;
export function tickBoss(s: BossState, dtMs: number): BossState;
export function hitBoss(s: BossState, word: string): BossState;
export function blockAttack(s: BossState, attackId: number): BossState;
export function bossWords(s: BossState, words: readonly string[], minChars: number): { state: BossState; chunk: string };
```

- `maxHp = round(rating * 5 * 1.5)` (characters). `rating` is clamped to 15–150.
- Damage = word length, doubled when the word contains any item. `hp` never below 0; 0 → `WON`.
- Phase 2 below or at 66% of `maxHp`, phase 3 at or below 33%.
- At `nextAttackAt` with no attack active: pick a shield word of 5–8 letters (prefer one containing
  an item); time = `max(3000, length * (60000 / (rating * 5)) * 2.5)` ms.
- Blocking clears it. Expiry removes 1 heart; 0 → `LOST`. Either way the next attack is
  `elapsedMs + interval(phase)`.
- `bossWords`: about half the words contain an item; ends with a space.
- Name: `The {ITEM} {BossName}` using the first item uppercased, e.g. `The Q Kraken`; with no
  items, `The Hungry {BossName}`.
- Nothing changes once `status` is not `FIGHT`.

**Tests:** scripted win and loss; phases; expiry; determinism.

**Verify:** Standard checks.
**Depends on:** F16

## [x] F20 – Weakness boss screen

**Goal:** Fight your own weak keys.

**Files:** new `web/src/routes/BossPage.tsx`,
`components/boss/{BossArt,BossBar,ShieldPrompt,BossResult}.tsx`, `hooks/useBossFight.ts`;
`routes/PlayPage.tsx`.

- Route `/boss`, Play card "Weakness Boss". Items = top 3 from `weaknesses` of your history
  (empty if none, with the hint `Play a few games so the boss can learn your weak spots.`).
  `rating` = your average WPM from the profile, or 40.
- Original SVG boss per name, changing expression per phase; HP bar labelled `Boss health`;
  hearts shown as filled and empty pieces with the text `{n} hearts`.
- Normal typing uses `useTypingEngine` with growing `bossWords`; each committed word calls
  `hitBoss`. During an attack, the main input locks and a `ShieldPrompt` takes focus showing the
  word and a countdown bar; typing it exactly calls `blockAttack` and focus returns.
  Announce attacks in an assertive live region.
- Tick every 100 ms; pause when the tab is hidden.
- Result: win or loss, time, per-item stats for this fight, "Fight again". Save typing history and
  post one `BOSS` result (`meta.hearts`, `meta.items`).
- Keep `BossArt`, `BossBar` and `ShieldPrompt` free of solo-only logic; the raid reuses them.

**Tests:** attack locks input and blocking restores it; one result posted; hint without history.

**Verify:** Standard checks; build check; win and lose one fight.
**Depends on:** F19, F17
