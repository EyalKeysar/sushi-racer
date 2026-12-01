# Phase 4 – Looks, rewards and reactions (F21–F27)

## Before you start

- A **world** is a full look: colours, belt, scenery and particles. `classic` is today's look and
  keeps the light/dark toggle. Every other world has one fixed scheme.
- Colour values may appear in theme data files (like `tokens.css`). Components still use tokens.

## [x] F21 – Theme system and world palettes

**Goal:** Themes are data and can be switched.

**Files:** new `shared/src/theme.ts`; new `web/src/themes/{worlds.ts,applyTheme.ts}`;
`context/PrefsContext.tsx`; new `components/layout/WorldPicker.tsx`; `Header.tsx`.

```ts
export const THEME_TOKENS = ['bg','surface','surface-2','border','text','text-muted','primary',
  'primary-hover','on-primary','link','correct','error','error-bg','success','warning-bg','belt',
  'belt-slat','belt-edge','wood','wood-dark','noren','focus','plate-inner'] as const;
export type ThemeToken = (typeof THEME_TOKENS)[number];
export const BELT_STYLES = ['slats','bamboo','neon','pixel','bubbles','metal','scanline'] as const;
export const SCENERY = ['none','neon','woodblock','pixel','sea','space','terminal'] as const;
export const PARTICLES = ['none','petals','bubbles','stars','rain','bits'] as const;
export interface ThemeSpec {
  id: string; name: string; scheme: 'light' | 'dark';
  colors: Record<ThemeToken, string>;
  belt: (typeof BELT_STYLES)[number];
  scenery: (typeof SCENERY)[number];
  particles: (typeof PARTICLES)[number];
}
export function contrastRatio(a: string, b: string): number; // WCAG 2 relative luminance
export function contrastProblems(colors: ThemeSpec['colors']): string[];
export function parseThemeSpec(value: unknown): ThemeSpec | { error: string };
```

- `contrastProblems` requires 4.5:1 for `text`/`bg`, `text`/`surface`, `text-muted`/`surface`,
  `correct`/`surface`, `error`/`surface`, `link`/`surface`, `on-primary`/`primary`, and 3:1 for
  `focus`/`bg`.
- `parseThemeSpec` accepts only these keys; colours must match `^#[0-9a-fA-F]{6}$`; `name` is
  1–30 characters without `<` or `>`.
- `applyTheme(spec | null)`: set `--sr-<token>` as inline properties on `<html>`, toggle `dark`
  from `scheme`, set `data-belt`. `null` (classic) removes them all.
- `PrefsContext` adds `world: string` (`sr.world`, default `classic`) and `setWorld`. The sun/moon
  button is disabled outside classic, labelled `Theme is set by the world`.
- `WorldPicker`: header select "World" listing worlds; an unknown stored id falls back to classic.
- Belt styles are CSS in `index.css` under `[data-belt='…'] .belt`.

**World palettes** (checked for the contrast rules above; copy exactly into `worlds.ts`)

<!-- palettes:start -->
```json
[
 {"id":"neon-tokyo","name":"Neon Tokyo","scheme":"dark","belt":"neon","scenery":"neon","particles":"rain","colors":{"bg":"#0b0820","surface":"#151033","surface-2":"#1f1846","border":"#3a2d72","text":"#f5f0ff","text-muted":"#b3a6e0","primary":"#ff4fd8","primary-hover":"#ff7ae2","on-primary":"#16041f","link":"#5ee7ff","correct":"#5cffa8","error":"#ff7a90","error-bg":"#4a1030","success":"#3fd98a","warning-bg":"#3d2f55","belt":"#120d2c","belt-slat":"#5b3fd1","belt-edge":"#ff4fd8","wood":"#2a1f5c","wood-dark":"#1c1442","noren":"#c2188f","focus":"#5ee7ff","plate-inner":"#ece6ff"}},
 {"id":"edo-woodblock","name":"Edo Woodblock","scheme":"light","belt":"bamboo","scenery":"woodblock","particles":"petals","colors":{"bg":"#f2e6cd","surface":"#fbf4e3","surface-2":"#ecdcbc","border":"#c9b087","text":"#22303c","text-muted":"#5a5145","primary":"#b8402b","primary-hover":"#a33622","on-primary":"#fff8ea","link":"#8f2f1e","correct":"#2e5f2a","error":"#a3142e","error-bg":"#f6cfc7","success":"#5f8f3c","warning-bg":"#f3dc9a","belt":"#8c6a3f","belt-slat":"#a5804f","belt-edge":"#5f4527","wood":"#9a6b3a","wood-dark":"#704a25","noren":"#1f4e79","focus":"#1f5fa8","plate-inner":"#fffaf0"}},
 {"id":"pixel","name":"8-bit","scheme":"dark","belt":"pixel","scenery":"pixel","particles":"stars","colors":{"bg":"#1a1c2c","surface":"#262b44","surface-2":"#333c57","border":"#566c86","text":"#f4f4f4","text-muted":"#b8c2d6","primary":"#ffcd75","primary-hover":"#ffdc9e","on-primary":"#1a1c2c","link":"#73eff7","correct":"#a7f070","error":"#ff8b8b","error-bg":"#5d1f35","success":"#38b764","warning-bg":"#5a4a20","belt":"#333c57","belt-slat":"#566c86","belt-edge":"#94b0c2","wood":"#b86f50","wood-dark":"#733e39","noren":"#3b5dc9","focus":"#73eff7","plate-inner":"#f4f4f4"}},
 {"id":"deep-sea","name":"Deep Sea","scheme":"dark","belt":"bubbles","scenery":"sea","particles":"bubbles","colors":{"bg":"#04202c","surface":"#0a3040","surface-2":"#104155","border":"#1d5c72","text":"#e8fbff","text-muted":"#9cc7d3","primary":"#ffb26b","primary-hover":"#ffc48f","on-primary":"#08222c","link":"#7fe7dc","correct":"#8ef0a0","error":"#ff9a9a","error-bg":"#552233","success":"#3ec48a","warning-bg":"#4a4320","belt":"#0d3a4a","belt-slat":"#1f6b80","belt-edge":"#082833","wood":"#2f6b5c","wood-dark":"#1f4a40","noren":"#1c7fa6","focus":"#7fe7dc","plate-inner":"#eaffff"}},
 {"id":"space","name":"Space Station","scheme":"dark","belt":"metal","scenery":"space","particles":"stars","colors":{"bg":"#07070d","surface":"#12131f","surface-2":"#1c1e2e","border":"#363a55","text":"#eef1ff","text-muted":"#a4a9c4","primary":"#8fb4ff","primary-hover":"#adc8ff","on-primary":"#0a1030","link":"#9fe0ff","correct":"#84eeb0","error":"#ff8fa3","error-bg":"#441828","success":"#37c17c","warning-bg":"#3e3a1c","belt":"#2a2d40","belt-slat":"#4a4f6e","belt-edge":"#171927","wood":"#5a5f7a","wood-dark":"#3b3f55","noren":"#5b46a8","focus":"#ffd166","plate-inner":"#e7eaf7"}},
 {"id":"terminal","name":"Hacker Terminal","scheme":"dark","belt":"scanline","scenery":"terminal","particles":"bits","colors":{"bg":"#000000","surface":"#07120a","surface-2":"#0d1f12","border":"#1f4d2b","text":"#d6ffe0","text-muted":"#7fc392","primary":"#39ff88","primary-hover":"#6bffa6","on-primary":"#00210d","link":"#7dffb3","correct":"#39ff88","error":"#ff7b72","error-bg":"#3d1210","success":"#2bbf66","warning-bg":"#33300a","belt":"#08180d","belt-slat":"#1d5c32","belt-edge":"#39ff88","wood":"#12351f","wood-dark":"#0a2213","noren":"#146c38","focus":"#ffd75f","plate-inner":"#d6ffe0"}}
]
```
<!-- palettes:end -->

**Tests:** every world and both classic palettes pass `contrastProblems`; parser rejects extra
keys, `url(...)`, short hex and long names; applying then choosing classic leaves no inline styles.

**Verify:** Standard checks; switch through every world on the race screen.
**Depends on:** F20

## [x] F22 – World scenery and particles

**Goal:** Each world feels like a place.

**Files:** new `web/src/components/scenery/{Scenery,Particles}.tsx` and one file per world;
`AppShell.tsx`, `Track.tsx`, `ChefCounter.tsx`, `styles/index.css`.

- `Scenery`: a fixed, `aria-hidden`, `pointer-events: none` layer behind page content, original
  SVG: **neon** skyline with signs; **woodblock** waves and a mountain; **pixel** blocky clouds and
  hills; **sea** seaweed and fish silhouettes; **space** planet and station windows; **terminal**
  faint code columns.
- Cards keep solid backgrounds so scenery never sits behind passage text.
- `Particles`: at most 30 CSS-animated elements, positions from a fixed seed.
- The track gets class `race-near-finish` when any racer passes 80%; each scenery reacts with one
  small change (lights brighten, fish gather, and so on).
- Under reduced motion: no particles, no scenery animation.
- Use transforms and opacity only.

**Tests:** scenery is hidden from assistive tech; particles absent with `.reduce-motion`; the
near-finish class appears at 80%.

**Verify:** Standard checks; build check; screenshot each world during a 10-racer room.
**Depends on:** F21

## [x] F23 – Theme studio

**Goal:** Players make and share themes.

**Files:** schema + migration `themes`; new `server/src/http/routes/themes.ts`; new
`web/src/routes/ThemeStudioPage.tsx`, `components/themes/{ColorEditor,Preview,Gallery}.tsx`;
`PrefsContext.tsx`, `WorldPicker.tsx`, admin screens.

```prisma
model Theme {
  id        String   @id @default(cuid())
  ownerId   String
  owner     User     @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  name      String
  spec      String                     // JSON of ThemeSpec
  shared    Boolean  @default(false)
  createdAt DateTime @default(now())
}
```

| Route | Behaviour |
| ----- | --------- |
| `GET /api/themes` | `{ mine, shared }` |
| `POST /api/themes` `{ id?, spec, shared }` | accounts only; `parseThemeSpec`; sharing with contrast problems → 400 `VALIDATION`; at most 20 per user; `id` updates your own |
| `POST /api/themes/:id/delete` | owner or admin (admin deletions are audited) |

- `/themes/studio`: start from any world; a labelled colour input per token with hex text; selects
  for belt, scenery, particles; live preview (small track, passage with correct and error text,
  buttons) scoped to the preview element; list of contrast problems.
- "Save", "Share on this server", "Export" (download JSON), "Import" (file, errors shown).
- Guests can edit, preview, export and import, but not save.
- Saved and shared themes appear in `WorldPicker`; remember the full spec in localStorage
  (`sr.customTheme`) so it applies before data loads.

**Tests:** malicious imports rejected; share blocked on low contrast; owner-only update.

**Verify:** Standard checks; export a theme, import it, and apply it.
**Depends on:** F22

## [x] F24 – Achievements

**Goal:** Feats unlock rewards.

**Files:** new `shared/src/achievements.ts`; schema + migration `unlocks`; new
`server/src/achievements/{playerStats,evaluate}.ts`, `http/routes/achievements.ts`;
`realtime/io.ts`; routes `practice`, `games`, `daily`; new
`web/src/components/layout/UnlockToasts.tsx`.

```prisma
model Unlock {
  userId        String
  user          User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  achievementId String
  createdAt     DateTime @default(now())

  @@id([userId, achievementId])
}
```

`Achievement = { id, name, description, stat: keyof PlayerStats, atLeast: number, reward: string }`;
earned when `stats[stat] >= atLeast`. Reward ids are `<slot>:<name>`.

| id | name | description | stat ≥ value | reward |
| -- | ---- | ----------- | ------------ | ------ |
| first-bite | First Bite | Finish a race | finishedRaces 1 | plate:green |
| regular | Regular Customer | Finish 25 races | finishedRaces 25 | belt:red |
| favourite | House Favourite | Finish 200 races | finishedRaces 200 | belt:gold |
| quick-roll | Quick Roll | Reach 60 WPM | bestWpm 60 | skin:dragon-roll |
| lightning | Lightning Maki | Reach 90 WPM | bestWpm 90 | trail:lightning |
| blur | Blur | Reach 120 WPM | bestWpm 120 | skin:rainbow-nigiri |
| spotless | Spotless | 100% accuracy on 200+ characters | spotless 1 | plate:pearl |
| podium | Podium Chef | Win 10 races | wins 10 | accessory:chef-hat |
| daily-7 | Daily Regular | 7 Daily Specials in a row | dailyStreak 7 | belt:sakura |
| last-bite | Last Bite | Win a Sudden Death room | suddenWins 1 | skin:flame-tuna |
| mist | Through the Mist | Finish a Whiteout fog text | whiteout 1 | skin:ghost-nigiri |
| outrun | Outrun | Survive Endless Belt 3 minutes | endlessBest 180 | trail:rocket |
| compiled | Compiled | Finish 10 code snippets | codeFinishes 10 | belt:terminal |
| pupil | Star Pupil | Complete 5 Sensei lessons | senseiLessons 5 | accessory:headband |
| fears | Face Your Fears | Win 3 boss fights | bossWins 3 | skin:shadow-roll |
| wall | The Wall | Clear Belt Defense wave 10 | defenseBest 10 | plate:jade |
| fortress | Fortress | Clear Belt Defense wave 25 | defenseBest 25 | skin:golden-gunkan |
| untouched | Untouched | A flawless Defense game of 5+ waves | defenseFlawless 1 | emote:too-easy |
| chef-down | Order Up | Defeat the Hungry Chef | raidWins 1 | skin:chef-special |
| no-crumbs | No Crumbs Left | Win a raid with nobody downed | raidClean 1 | trail:stars |
| lifeguard | Lifeguard | Rescue or revive 10 teammates | rescues 10 | emote:got-you |
| omakase | Omakase Master | Win a Sushi Run | runWins 1 | accessory:crown |

`PlayerStats` comes only from stored data: `finishedRaces` and `wins` (PUBLIC/PRIVATE; a win needs
`racerCount >= 2`), `bestWpm` (ranked finished results), `spotless`, `dailyStreak` (longest ever),
`suddenWins` (PRIVATE, rules containing `SD`, place 1, 2+ racers), `whiteout` (finished, rules
containing `FOG:WHITEOUT`), `codeFinishes`, and from `GameResult`: `endlessBest`, `senseiLessons`,
`bossWins`, `defenseBest`, `defenseFlawless` (flawless and score ≥ 5), `raidWins`, `raidClean`
(win and not `teamDowned`), `rescues` (sum of `saves + revives`), `runWins`. Later games need no
changes here.

- `evaluateUser(prisma, userId): Promise<string[]>` returns newly unlocked ids; safe to repeat.
- Races: register a `deps.results.onSaved` hook (P04) in `createRealtime` that evaluates each
  user id and emits `achievement:unlocked` `{ ids }` to that user's sockets (add the event).
- Practice, game and daily routes evaluate after saving and return the ids in `unlocked`
  (the hook skips mode `PRACTICE`, so nothing is announced twice).
- `GET /api/achievements` evaluates first (this backfills old history) →
  `{ earned: [{ id, createdAt }], stats }`. Guests: empty lists.
- Web: a toast per unlock, `Unlocked: {name}`.

**Tests:** one per rule at the threshold and just below; evaluating twice adds nothing.

**Verify:** Standard checks; an account with old races receives its achievements.
**Depends on:** F23

## [x] F25 – Wardrobe and achievements page

**Goal:** Wear what you earned.

**Files:** schema + migration `loadout` (`User.loadout String @default("{}")`); new
`shared/src/cosmetics.ts`; `auth/identity.ts`; `http/routes/me.ts`; `race/{raceRacers,
raceOutput,types}.ts`; `components/sushi/Sushi.tsx` (split art into `skins.tsx`,
`accessories.tsx`); `Lane.tsx`; new `web/src/routes/{WardrobePage,AchievementsPage}.tsx`.

- `Loadout = { skin?: string; accessory?: string; plate?: string; belt?: string; trail?: string }`
  (values are the part after the colon). `Identity.cosmetics?: Loadout` and
  `RacerDTO.cosmetics?: Loadout`; bots have none.
- `canEquip(loadout, unlockedIds)` checks each value against the achievement rewards.
- `POST /api/me/loadout` `{ loadout }`: accounts only; locked item → 403 `FORBIDDEN`
  "You haven't unlocked that yet." The client then calls `reconnectSocket()`.
- Art, all in the `0 0 64 48` view box with the existing face:
  - Skins (replace the piece): `dragon-roll` green avocado scales on a long roll; `rainbow-nigiri`
    six coloured stripes; `flame-tuna` red piece with flame crest; `ghost-nigiri` pale, translucent
    with a wavy tail; `shadow-roll` black roll with violet glow; `golden-gunkan` gold wrap with
    pearls; `chef-special` striped piece with a tiny apron.
  - Accessories (drawn on top): `chef-hat`, `headband`, `crown`.
  - Plates (rim colour): `green #4caf50`, `pearl #e8e4f0`, `jade #00a86b`.
  - Belts (that racer's lane): `red #9e2b2b`, `gold #b8860b`, `sakura #c76b8f`,
    `terminal #0f5f2c`; set as belt background colour, keep the slats.
  - Trails (behind the sushi while racing): `lightning`, `rocket`, `stars`; hidden with reduced
    motion.
- Give every sushi a 1 px outline in `--sr-text` at low opacity so it reads in all worlds.
- `/wardrobe`: per slot, radio group with previews; locked ones disabled with
  `Locked: {achievement name}`. `/achievements`: grid with progress `{value}/{target}`.
  Link both from `AccountMenu` and Play.

**Tests:** locked item refused; cosmetics travel to another client's snapshot; every reward id in
the table has art or a colour (emotes excepted).

**Verify:** Standard checks; two browsers see each other's loadouts.
**Depends on:** F24

## [x] F26 – Emotes and trash talk

**Goal:** Quick reactions in races.

**Files:** new `shared/src/emotes.ts`; events, schemas, handlers; `race/{Race,rooms,
RaceManager}.ts`; new `web/src/components/race/{EmoteBar,SpeechBubble}.tsx`, `RaceView.tsx`,
`Lane.tsx`, `useRaceSession.ts`.

- `EMOTES` (id → text): `hi` "👋 Hi!", `slow` "Too slow, tuna!", `rice` "Rice to meet you",
  `roll` "On a roll!", `wasabi` "Wasabi?!", `gg` "Good game", `kiss` "Chef's kiss",
  `again` "Rematch?". Unlockable: `too-easy` "Too easy.", `got-you` "I got you!".
  `EMOTE_COOLDOWN_MS = 2000`, `EMOTE_SHOW_MS = 2000`, `BOT_EMOTE_CHANCE = 0.3`.
- Events: client `'race:emote': ({ emoteId }, ack)`; server `'race:emote': ({ racerId, emoteId })`.
- Server: racers only (spectators → `NOT_IN_RACE`), any status; unknown or locked id →
  `VALIDATION`; faster than the cooldown → `RATE_LIMITED`; when `emotesEnabled` is false →
  `FORBIDDEN` "Emotes are turned off." Broadcast to racers and spectators.
- After a bot finishes, with the chance above it sends `gg` once.
- `EmoteBar` under the track: buttons showing `Alt+1`…`Alt+8` (unlocked extras are click only).
  Shortcut: `e.altKey && !e.ctrlKey && /^Digit[1-8]$/.test(e.code)`, with `preventDefault`
  (AltGr reports Ctrl, so it is ignored). Clicking must not steal typing focus
  (`onMouseDown` → `preventDefault`).
- Bubble above the sender's sushi for 2 s. Button "Mute emotes" (`sr.muteEmotes`).
- Live region: announce received emotes only once the race is finished.
- Hide the bar when the server setting is off.

**Tests:** cooldown, spectator, disabled setting, locked emote; shortcut keeps focus.

**Verify:** Standard checks; check Alt+1…8 in Chrome, Edge and Firefox if available.
**Depends on:** F25

## [x] F27 – Photo finish

**Goal:** Replay close endings and save a picture.

**Files:** new `web/src/lib/photoFinish.ts`, `components/race/PhotoFinish.tsx`;
`useRaceSession.ts`, `RaceView.tsx`.

- Constants (web): `PHOTO_GAP_MS = 500`, `PHOTO_LEAD_MS = 2000`, `PHOTO_TAIL_MS = 300`,
  `PHOTO_SPEED = 0.25`.
- `useRaceSession` keeps the last 50 ticks of the round: `{ at: serverNow, progress: Record<racerId,
  number> }`; cleared on a new round.
- `photoFinish(snapshot)` returns `{ first, second, gapMs }` when the round is FINISHED, two racers
  finished and `second.durationMs - first.durationMs <= 500`; else `null`.
- `positionAt(history, racer, goAt, L, t)`: at or after the finish time (`goAt + durationMs`) it
  is `L`; before it, interpolate between ticks, treating the finish as a final point at `L`.
- Overlay (a `Dialog`) opens once per round: the two (up to four closest) racers over the window
  `[firstFinish - 2000, secondFinish + 300]` at quarter speed with a zoomed finish line, then a
  still frame with `by {gap} s`. Escape or "Skip" closes it; "Watch again" and "Save photo".
  Reduced motion shows only the still frame.
- "Save photo": a 1200×630 canvas with background and text colours read from the theme, the
  finish line, each sushi, names, times, gap, passage title and date. Draw sushi by serialising
  its SVG into a `data:image/svg+xml` URL after replacing `var(--sr-plate-inner, #FFFFFF)` with the
  computed colour. Download `canvas.toDataURL('image/png')` as
  `photo-finish-<yyyymmdd-hhmm>.png`. Do not change the content security policy.

**Tests:** trigger at 500 ms and not at 501; interpolation; skip closes; one opening per round.

**Verify:** Standard checks; build check; force a close finish in practice rooms and open the saved
file.
**Depends on:** F26
