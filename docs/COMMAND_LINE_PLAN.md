# Sushi Racer – Command line plan

A command line inside the website, so that every feature can be reached and fully used with the
keyboard alone. Written 2026-12-05 against commit `17772e8` (wave 2 finished). The owner's
decisions are recorded in §8.

This is a **separate plan**: it is not part of `FEATURE_PLAN.md` and its wave 2 files. Its tasks
are taken from this file only (§4).

## 1. The idea in one screen

Press `Ctrl+K` anywhere (or `/` when you are not typing a passage) and a command line opens in the
middle of the screen, over a dimmed page:

```
            ┌──────────────────────────────────────────────────────────┐
            │ › play practice --fog whiteout▏                          │
            ├──────────────────────────────────────────────────────────┤
            │ play practice --fog whiteout   Practice in Fog of Rice   │  ← ↑↓ to pick
            │ play practice --sudden         Practice in Sudden Death  │
            │ play practice --code python    Practice in Code Kitchen  │
            ├──────────────────────────────────────────────────────────┤
            │ World set to Space.                                      │  ← last results
            ├──────────────────────────────────────────────────────────┤
            │ Tab completes · Enter runs · ↑ history · Esc closes      │
            └──────────────────────────────────────────────────────────┘
```

- **Commands are verbs with arguments**: `play boss`, `world neon-tokyo`, `leaderboard avg week`,
  `profile sushi_fan`, `join ABC234`. Words are matched loosely (`pl bo` finds `play boss`).
- **Two layers**: global commands that work on every page, and page commands that exist only while
  their page is open (`again` on a results screen, `wear` in the wardrobe, `kick` in the control
  room). `help` always shows what is available _here_.
- **A safety net**: `press <button>` and `focus <field>` reach any visible button, link or field by
  its accessible name. Every feature is reachable from day one, before it has a command of its own.
- The command line is an extra way in. The mouse and Tab still work; nothing is removed.

## 2. Design decisions

### 2.1 Opening it without breaking typing

The game listens to almost every key, so the trigger must never collide with typing:

| Key                    | Where                                   | Why                                                                   |
| ---------------------- | --------------------------------------- | --------------------------------------------------------------------- |
| `Ctrl+K` (`⌘K` on Mac) | Everywhere, mid-race too                | Typing never uses Ctrl; browsers let pages take it (GitHub, Slack do) |
| `/`                    | Only when focus is not in a text field  | Quick to reach; on a typing screen `/` is a passage character         |
| Header button          | Everywhere                              | Discoverable, and usable on touch screens                             |

Closing: `Esc`, or `Ctrl+K` again. Focus returns to where it was (the typing input, if a game is
running).

**Not during the Daily Special.** From the daily's countdown until its result shows, the keys do
nothing and the header button is disabled with the title `Not during the Daily Special`. The
daily is one try a day, so nothing may interrupt it. On the result screen the command line works
again.

### 2.2 Who owns the keyboard

Today ten places listen to `keydown` on `window` or `document` (list in K01). Several would fight
the command line: the race refocuses its input on _any_ key, Belt Defense captures letters, the
raid takes `Escape` and digits, `useEnterKey` restarts a game on `Enter`, practice starts a new
passage on `Esc`, and `Alt+1…8` sends emotes.

One small module, `apps/web/src/lib/keyboard.ts`, decides: while the command line is open, every
page-level listener ignores keys (`if (keysTaken()) return;`). This is the first task, because
everything else depends on it.

### 2.3 What happens to a game while it is open

**Solo games pause.** Opening the command line pauses every game that only you are playing;
closing it counts down again (the normal countdown) and the clock carries on from where it
stopped. Time spent in the command line never counts against your speed.

| Game                                                | While open                                                    |
| --------------------------------------------------- | ------------------------------------------------------------- |
| Weakness Boss, Sushi Run boss, Belt Defense, Endless | Pause (they already pause for a hidden tab; same path)       |
| Practice (all variants, Code Kitchen), Sensei drills, Sushi Run typing encounters | Pause (new: K05) |
| Public race, private room, Hungry Chef raid         | Keep running: others share the clock. The panel says `The race is still going.` |
| Daily Special                                       | The command line cannot open (§2.1)                           |

A paused game shows the same `Paused` overlay the boss uses today.

### 2.4 Commands are data, like the mode list

`MODES` in `modes/registry.ts` already drives the Play page. The command line reads the same lists
instead of repeating them:

- `play <mode>` takes its choices from `MODES`: a new mode gets a command for free.
- `world <name>` from `WORLDS` and the player's own and shared themes (`useThemes`).
- `sushi <kind>`, `--fog <level>`, `--code <language>` from the constants in `@sushi/shared`.
- Practice variants already live in the address (`?mode=fog&fog=whiteout`), so
  `play practice --fog whiteout` only navigates.

A command is a plain object:

```ts
interface Command {
  id: string; // 'play'
  words: string[]; // ['play', 'start'] – the name and its aliases
  summary: string; // 'Start a game mode'
  args?: ArgSpec[]; // positional and --flag arguments, each with completions
  group: 'go' | 'play' | 'look' | 'account' | 'page' | 'admin' | 'help';
  available?: (ctx: CommandContext) => boolean; // e.g. signed in, admin, racing
  confirm?: (args: Args) => string | null; // a question that needs `y` before running
  run: (args: Args, ctx: CommandContext) => CommandResult | Promise<CommandResult>;
}
type CommandResult = { message?: string; error?: string } | void;
```

`CommandContext` gives `navigate`, `identity`, `prefs`, `toast` and the current path, so commands
never reach into components.

### 2.5 Look and accessibility

- A centred modal panel (`w-[min(92vw,640px)]`, about a fifth of the way down the screen) over a
  dimmed page, built on the existing `Dialog` behaviour: focus trap, `Esc`, focus return.
- From top to bottom: the input, the suggestions, the last few results, a one-line key hint.
- The input is an ARIA combobox (`role="combobox"`, `aria-expanded`, `aria-controls`,
  `aria-activedescendant`) over a `listbox` of suggestions; at most 8 shown, the rest by scrolling.
- Results and errors also go to a polite live region.
- Themed with the design tokens (`bg-surface`, `font-mono`, `shadow-raised`…), readable in every
  world, and no animation when reduced motion is on.

### 2.6 Safety

- **Never type a password into the command line.** `login` and `signup` only open their pages with
  the name filled in. History is stored in `localStorage` (`sr.cmdHistory`, last 50), so it must
  never hold secrets; password resets open the control room's own form.
- Destructive commands (`logout`, admin delete, end, kick, theme delete) ask first:
  `Delete sushi_fan? Type y to confirm.`
- Admin commands exist only for admins (`available`), and the server still checks every request.
- Offline as always: no new dependency, the matcher is written by hand.

## 3. The commands

Global (every page):

| Command                                          | Does                                          | Examples                                                                       |
| ------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------ |
| `help [command]`                                 | Lists what works here, or explains one        | `help`, `help play`                                                            |
| `keys`                                           | Shows this page's keyboard shortcuts          |                                                                                |
| `go <page>`                                      | Opens a page                                  | `go home`, `go play`, `go leaderboard`, `go wardrobe`                          |
| `back`                                           | Browser back                                  |                                                                                |
| `play <mode> [options]`                          | Starts a mode from `MODES`                    | `play boss`, `play practice --sudden`, `play practice --code c --difficulty 3` |
| `race`                                           | Joins a public race                           |                                                                                |
| `room new` / `join <code>`                       | Private room: create, or join by code         | `join ABC234`                                                                  |
| `raid [code]`                                    | Opens a raid lobby, or joins one              | `raid ABC234`                                                                  |
| `theme light\|dark\|toggle`                      | Light or dark (when the world allows)         |                                                                                |
| `world <name>\|list\|off`                        | Picks a world or a saved theme                | `world space`, `world list`                                                    |
| `motion on\|off`                                 | Reduced motion                                |                                                                                |
| `sushi <kind>`                                   | Changes your sushi                            | `sushi tamago`                                                                 |
| `leaderboard [best\|avg] [all\|week] [language]` | Opens the board with those choices            | `leaderboard avg week`                                                         |
| `profile [name]`                                 | Your profile, or someone's                    | `profile sushi_fan`                                                            |
| `login [name]` / `signup [name]` / `logout`      | Account pages (no passwords here)             |                                                                                |
| `history`, `clear`                               | Command history, clear the results            |                                                                                |
| `press <name>` / `focus <name>`                  | Safety net: any visible button, link or field | `press "Copy link"`, `focus search`                                            |

Page commands (registered by the page with `useCommands`):

| Page                                    | Commands                                                                                                                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Practice                                | `new` (new passage), `mode classic\|sudden\|fog\|code`, `fog <level>`, `language <l>`, `difficulty <n>`, `guide on\|off` (finger guide)                                   |
| Any results screen                      | `again`, `photo` (photo finish), `report` (typing report), `save photo`                                                                                                   |
| Race / room / raid                      | `emote <n\|name>`, `leave`; host: `start`, `rules …`, `copy link`                                                                                                         |
| Raid fight                              | `help <n>` (open teammate task n, same as Esc + n)                                                                                                                        |
| Boss / defense / run / endless / sensei | `start`, `quit`; run map: `node <n>`; defense: `build <tower> <spot>`                                                                                                     |
| Leaderboard                             | `board best\|avg`, `period all\|week`, `language <l>`                                                                                                                     |
| Profile                                 | `tab <name>`, `speed` (open the speed graph)                                                                                                                              |
| Wardrobe / achievements                 | `wear <item>`, `remove <slot>`, `show <achievement>`                                                                                                                      |
| Theme studio                            | `colour <token> <#hex>`, `belt <pattern>`, `save`, `share`, `delete`                                                                                                      |
| Passage studio                          | `new`, `import`, `edit <title>`, `disable <title>`                                                                                                                        |
| Control room (admin)                    | `tab <name>`, `kick <player>`, `end <race>`, `notice "<text>" <minutes>`, `clear notice`, `player <name> rename\|reset-password\|sign-out\|delete`, `backup`               |

No `pause` or `resume` commands: opening the command line pauses, closing it resumes.

## 4. Workflow and rules (every task)

- Take the **first** task in §5 whose heading starts with `## [ ]`. Do only that task.
- Otherwise follow the workflow in `CLAUDE.md` (read, implement with tests, check, tick the heading
  here, commit `<TaskID>: <title>`, do not push unless asked), and the rules in
  `docs/FEATURE_PLAN.md` §3: offline, no new dependency, accessibility is part of done, files under
  about 300 lines, tests next to the code. Notes go in a `## Command line` section at the end of
  `docs/wave2/NOTES.md`.
- Commands live in `apps/web/src/commands/`. Pure parts (parsing, matching) have no React and get
  plain unit tests.
- Standard checks: `npm run check`. Tasks that change pages also run `npm run e2e:edge`.

## 5. Tasks

## [x] K01 – Keyboard ownership

**Goal:** One place decides who gets a key, so the command line can take the keyboard safely.

**Files:** new `web/src/lib/keyboard.ts`; the listeners in `components/defense/KeyCapture.tsx`,
`components/race/EmoteBar.tsx`, `components/race/RaceView.tsx`, `routes/PracticePage.tsx`,
`hooks/useEnterKey.ts`, `hooks/useRaidTasks.ts`, `components/layout/Header.tsx`,
`components/layout/AccountMenu.tsx`, `lib/device.ts`.

- `takeKeys(owner: string): () => void` and `keysTaken(): boolean`, plus `useKeysTaken()` for
  React. Nested owners are counted, so two overlays cannot release each other.
- Every page-level `keydown` listener returns early while keys are taken. `device.ts` still notices
  a physical keyboard.
- Typing inputs are untouched: they only receive keys while focused, and the command line takes the
  focus.

**Tests:** for each listener, a key while taken does nothing and works again once released.

## [x] K02 – Parser and matcher

**Goal:** Turn a line of text into a command and arguments, rank suggestions, and complete.

**Files:** new `web/src/commands/{types,parse,match}.ts` (+ tests).

- Tokens split on spaces; `"double quotes"` keep spaces; `--flag value` and `--flag` (boolean).
- Matching per word: exact, then prefix, then in-order letters (`lb` → `leaderboard`), case
  ignored. Ranking also favours recently used commands.
- `complete(line, commands, ctx)` → the suggestions for the word under the caret, each with the
  full line it would produce and a one-line summary.
- Unknown words give `Unknown command "plya". Did you mean "play"?` (edit distance ≤ 2).
- Wrong arguments give the usage line from the command's `args`.

**Tests:** quoting, flags, ranking order, completion of the 1st and 2nd word, did-you-mean.

## [x] K03 – Registry and page commands

**Goal:** Global commands and page commands in one list, with availability.

**Files:** new `web/src/commands/{registry.ts,CommandsContext.tsx,useCommands.ts}`.

- `CommandsProvider` (inside `AppShell`) holds the global list and the page lists.
- `useCommands(commands)` adds a page's commands while it is mounted (always the latest list, so
  no dependency array); the latest page wins
  on a name clash, so `new` on Practice and on the Passage studio never meet.
- `run(line)` parses, checks `available`, asks `confirm` questions, awaits `run`, and returns the
  result. Errors thrown by `run` become messages, never crashes.

**Tests:** page commands appear and disappear with the page; unavailable commands are hidden from
suggestions and refused with a reason (`Sign in to use profile.`).

## [ ] K04 – The command line panel

**Goal:** The centred panel (§1, §2.5).

**Files:** new `web/src/components/command/{CommandLine,Suggestions,Results}.tsx`,
`components/layout/{AppShell,Header}.tsx`, `routes/DailyPage.tsx`.

- Opens on `Ctrl/⌘+K` anywhere and `/` outside text fields; header button labelled
  `Command line` with `aria-keyshortcuts="Control+K"`. Takes the keys (K01) while open.
- Input with ghost text for the best completion; `Tab` accepts it, `↑/↓` move in suggestions (or
  through history when the input is empty or unchanged), `Enter` runs, `Esc` closes.
- The last 5 results under the suggestions; `help`, `keys`, `history`, `clear`.
- A `useCommandLineBlocked(reason)` hook a page calls to switch the command line off; the Daily
  Special calls it from countdown to result (§2.1).
- Exposes `useCommandLineOpen()` for K05.

**Tests:** open and close with focus return; Tab completion; history; a result is announced; `/`
in a typing input types `/`; `Ctrl+K` does nothing during the daily try and works on its result.

## [ ] K05 – Solo games pause

**Goal:** Opening the command line pauses every solo game (§2.3).

**Files:** new `web/src/hooks/usePauseSignal.ts`; `hooks/{useBossFight,useDefense,useEndless,
usePracticeSession,useDojo,useTimedDrill,useSoloRun}.ts`, and the screens that show `Paused`.

- `usePauseSignal()` is true while the tab is hidden **or** the command line is open. The three
  games that already pause for a hidden tab switch to it, so both causes take the same path:
  pause, then the normal countdown on return.
- Practice, Code Kitchen, Sensei drills and Sushi Run typing encounters gain the same pause: the
  input locks, the clock stops (the paused time is added to `perfGo`), and the `Paused` overlay
  shows. Results and the typing history must not count the paused time.
- Shared-clock games (race, room, raid) do not pause; the panel shows `The race is still going.`

**Tests:** per game, open → paused and clock frozen; close → countdown, then the clock carries on;
WPM after a long pause equals WPM without one.

## [ ] K06 – Global commands

**Goal:** Everything in §3's first table.

**Files:** new `web/src/commands/global/{go,play,look,account}.ts`; `routes/LoginPage.tsx`,
`routes/SignupPage.tsx`; a small shared hook if `room new` needs the creation code that lives in
`routes/HomePage.tsx`.

- `play` builds addresses from `MODES` and the practice query (`usePracticeMode` format).
- `world` lists `WORLDS` plus the player's themes; `world list` prints them.
- `sushi` saves through the identity context, exactly like the picker.
- `login <name>` opens `/login?username=<name>` and the page fills the field; the same for signup.

**Tests:** each command's effect (address, preference, toast), and that `play` offers every `MODES`
entry.

## [ ] K07 – Page commands, part 1: playing

**Goal:** Every game screen can be started, controlled and left from the keyboard.

**Files:** pages and hooks of practice, race, room, raid, boss, defense, run, endless, sensei, and
the results components.

- The commands in §3's page table for these screens. Each one calls the same function its button
  calls; no game logic moves.
- Belt Defense building and the run map are the hard cases: check they need no pointer at all.

**Tests:** per page, one test that plays through using only commands and typing.

## [ ] K08 – Page commands, part 2: the rest

**Goal:** Leaderboard, profile, wardrobe, achievements, theme studio, passage studio, control room.

**Files:** those pages.

- Admin commands appear only for admins and ask before anything destructive.
- Theme studio colour commands use the same contrast checks as the form.

**Tests:** as K07, plus "a player never sees admin commands".

## [ ] K09 – The safety net

**Goal:** `press` and `focus` reach anything visible that has no command yet.

**Files:** new `web/src/commands/global/press.ts`.

- Candidates: enabled, visible `button`, `a[href]`, `[role=button|tab|menuitem|option]`, inputs,
  selects and textareas inside `main`, an open `dialog`, and the header. Names come from the
  accessible name (`aria-label`, `aria-labelledby`, label, text).
- `press` closes the command line, then clicks; `focus` closes it and focuses the field.
- Suggestions list the names currently on screen, so `press` doubles as a map of the page.

**Tests:** finds a button by label and by text, skips hidden and disabled ones, focuses a labelled
field.

## [ ] K10 – Keyboard-only release check

**Goal:** Prove the promise: every feature, keyboard only.

**Files:** new `e2e/keyboard-only.spec.ts`, `README.md`, `docs/images/command-line.png`.

- A Playwright spec that never uses the mouse: sign up, play practice in each variant (pausing
  once through the command line), a public race, a boss, open results and the photo finish, change
  world and sushi, open the leaderboard and a profile, and check the daily blocks the command line.
- The coverage table in §6 filled in: every feature, its command, and its test.
- README: a "Keyboard and command line" section with the most useful commands.

**Verify:** standard checks, `npm run e2e:edge`, a manual pass without touching the mouse.

## 6. Coverage table (filled in by K10)

| Feature                     | Command         | Covered by |
| --------------------------- | --------------- | ---------- |
| Every mode on the Play page | `play <mode>`   | K06 test   |
| …                           |                 |            |

## 7. Out of scope

- Scripting, aliases defined by players, chaining with `;` or `&&`, and remote control from a
  real terminal (the server's `.bat` tools already cover admin work there).
- Voice control and gamepads.
- Changing any game rule or server behaviour.

## 8. Decisions (owner, 2026-12-05)

1. **Keys:** `Ctrl+K` everywhere, and `/` outside text fields.
2. **Pausing:** opening the command line pauses every solo game (§2.3, task K05).
3. **Daily Special:** the command line cannot open during the daily try (§2.1).
4. **Look:** a centred panel (§1, §2.5).
5. **Plan:** separate from `FEATURE_PLAN.md`; tasks are taken from this file (§4).
