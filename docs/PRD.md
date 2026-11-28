# Sushi Racer – Product Requirements (PRD)

Version 1.0 · 2026-11-28. Binding for implementation. Numbers here are the source of truth; they are mirrored as constants in `packages/shared/src/constants.ts` (see ARCHITECTURE.md §5).

## Contents
1. Vision
2. Target users
3. Scope: MVP vs later
4. User stories and acceptance criteria
5. Formulas (WPM, accuracy, progress, finishing order)
6. Typing rules (input model)
7. Race rules and timings
8. Edge cases
9. Decisions

---

## 1. Vision
Sushi Racer is a cheerful, real-time typing race. Every racer is a piece of sushi riding a conveyor belt; typing the passage correctly moves your sushi toward the chef's counter. It runs fully **on-premises and offline** (a school, office or LAN party can host it on one machine with no internet). It is free, has no ads, needs no email, and works for guests instantly.

## 2. Target users
| Persona | Need | Implication |
|---|---|---|
| Casual racer (teen/adult) | Quick fun race with others, no signup | Guest play, 1-click "Race now", bots fill empty races |
| Friends / classroom / office group | Race each other on a LAN | Private room link + code, host controls start, rematch |
| Self-improver | Track speed over time | Accounts, profile stats, WPM history chart, practice mode |
| Host / admin (IT person) | Run it offline on one box | Single process, SQLite file, one `npm start`, no external calls |

## 3. Scope

### 3.1 MVP (must ship)
1. **Practice (single player)**: race alone against the clock on a random passage; results shown; saved to profile when logged in.
2. **Public races**: automatic matchmaking into a race of up to 5 racers; bots fill lobbies so a race always has ≥3 racers.
3. **Private races**: create a room, share link `/r/<CODE>` or 6-char code; host starts the race; host can add/remove bots; "Race again" in the same room.
4. **Guest play**: no account required; guest gets a generated name and default sushi; guest results can be claimed by signing up in the same browser.
5. **Accounts** (local, offline): username + password; choose sushi piece; logout.
6. **Stats**: profile with races, average WPM (all / last 10), best WPM, average accuracy, wins, WPM history chart (last 50 races), recent races list.
7. **Leaderboard**: top 50 by best race and by last-10 average; all-time and last 7 days.
8. **Mobile spectating**: phones can open race/room links and watch; typing requires a physical keyboard.
9. Light + dark theme; reduced-motion support.

**Out of scope: anti-cheat.** No paste blocking, bot detection, result validation or verification tests (owner decision, 2026-11-28). Results are trusted as reported; race durations are measured by the server clock.

### 3.2 Later (not in MVP; no tasks exist for these)
- Per-key error stats ("weakest keys"), Keybr-style.
- Ghost race against your own best replay.
- Custom passages uploaded by host/admin; passage categories ("universes": numbers, long texts).
- Chat in private rooms; emoji reactions.
- Achievements and unlockable sushi pieces/plates.
- Sound effects.
- Admin web panel (MVP has CLI scripts only).
- Horizontal scaling (Redis adapter) and Postgres.

## 4. User stories and acceptance criteria

IDs are referenced from TASKS.md.

**US-01 Practice race** – As a visitor I can practise alone.
- AC1: Home → "Practice" opens `/practice`, loads a random active passage, shows a 3-second countdown, then focuses the input.
- AC2: The typing rules of §6 apply; my sushi moves along a single belt lane.
- AC3: On finishing I see WPM, accuracy, time, passage attribution and buttons "Practice again" (new passage) and "Retry this text".
- AC4: Pressing `Esc` at any time restarts with a new passage; `Ctrl+Enter`/`Tab` then `Enter` on the results focuses "Practice again".
- AC5: If logged in, the result is saved (mode `PRACTICE`) and appears on my profile; guests' practice results are saved against their guest id.

**US-02 Public race** – As a visitor I click "Race now" and race strangers or bots.
- AC1: I am placed into a public race in state `WAITING` that has a free slot; otherwise a new one is created.
- AC2: Lobby shows all racers (sushi, name, "BOT" tag for bots) and a timer "Starting in Ns".
- AC3: If fewer than 3 racers when the fill timer ends, bots are added so there are exactly 3.
- AC4: Countdown 5 s, then GO; text becomes typeable only at GO; typing before GO is ignored.
- AC5: Every racer's sushi moves in real time (≤ 200 ms delay on LAN).
- AC6: When I finish I see my place, WPM, accuracy and time immediately; the race results table completes when all humans finish or time runs out.
- AC7: "Race again" puts me in a new public race.

**US-03 Private race** – As a host I race my friends.
- AC1: Home → "Race friends" creates a room and opens `/r/ABC234` with a copyable link and code; I am the host (crown icon).
- AC2: Friends opening the link (or entering the code on Home) join the lobby; max 10 racers.
- AC3: Only the host sees "Start race" (enabled when ≥ 2 racers including bots), "Add bot" (disabled at 10 racers) and "×" to remove a bot.
- AC4: After results, the host sees "Race again" which moves everyone still in the room back to the lobby with a new passage; non-hosts see "Waiting for host…".
- AC5: If the host leaves, the earliest-joined remaining human becomes host.
- AC6: An unknown/expired code shows "Room not found" with a "Back home" button.

**US-04 Guest play** – As a guest I play without signup.
- AC1: First visit creates a guest identity (name like "Guest Wasabi 482", sushi `salmon-nigiri`), persisted by cookie for 365 days.
- AC2: Guests can do everything except appear on the leaderboard and change their username.
- AC3: Guests can pick a sushi piece (stored in the guest record).
- AC4: Signing up in the same browser moves all that guest's results to the new account.

**US-05 Account** – As a user I sign up and log in.
- AC1: Sign up with username (3–20 chars, `[A-Za-z0-9_]`, case-insensitive unique, not reserved) and password (8–72 chars) + confirmation.
- AC2: Errors are inline: "Username taken", "Username must be 3–20 letters, numbers or _", "Password must be at least 8 characters", "Passwords don't match", "Wrong username or password".
- AC3: Logged-in state survives browser restarts for 30 days; "Log out" ends the session on the server.
- AC4: No email, no external identity provider; admins reset passwords with `npm run admin:reset-password -w apps/server -- <username> <newPassword>`.

**US-06 Profile** – As a user I see my progress.
- AC1: `/u/<username>` shows the stats of §3.1-6, public to everyone on the instance.
- AC2: The chart shows WPM of the last 50 finished races (practice included, distinguished by a hollow dot).
- AC3: My own profile has "Edit" for sushi piece selection.

**US-07 Leaderboard** – As a user I compare myself.
- AC1: `/leaderboard` with tabs "Best race" / "Average (last 10)" and a toggle "All time" / "Last 7 days".
- AC2: Only registered users, only finished `PUBLIC`/`PRIVATE` results; "Average" requires ≥ 10 such races in the window.
- AC3: Top 50 rows: rank, sushi, username (links to profile), WPM (integer), accuracy (1 decimal), races count. My own row is highlighted, and if I'm not in the top 50 my rank is shown in a sticky row below.

**US-08 Mobile spectator** – As a phone user I can watch.
- AC1: On devices matching `(pointer: coarse)` and without a hardware keyboard detected, race and practice screens show the belt and passage read-only with the banner "Typing needs a physical keyboard. You can watch races from here."
- AC2: Public "Race now" on such devices shows the banner and a "Watch a live race" button that spectates the newest running public race (or says "No races running right now").
- AC3: If the user presses any physical key on a coarse-pointer device, spectator mode is turned off for the session (tablet with keyboard).

**US-09 Disconnect** – As a racer with flaky Wi-Fi I don't lose my race.
- AC1: If my connection drops for ≤ 30 s during a race, I reconnect automatically and continue from my last committed word; a toast "Reconnected" appears.
- AC2: Other racers see my sushi greyed with a "zzz" badge while I'm disconnected.
- AC3: If I'm gone > 30 s or the race ends, I'm marked DNF.

## 5. Formulas

All formulas are implemented once in `packages/shared/src/stats.ts` and used by both client and server.

Definitions:
- `L` = passage length in characters (`passage.text.length`, includes spaces and punctuation).
- `progressChars` = number of leading passage characters currently typed correctly (§6.4).
- `elapsedMs` = milliseconds since GO (`now - goAt`).

### 5.1 WPM
```
wpm(chars, ms) = ms <= 0 ? 0 : (chars / 5) / (ms / 60000)
```
- **Live WPM** (shown while racing) = `wpm(progressChars, elapsedMs)`, but shown as `0` while `elapsedMs < 1000`.
- **Final WPM** = `wpm(L, durationMs)`. Races: `durationMs` = server time when the finish arrives − GO (ARCHITECTURE.md §9.3). Practice: the client's own timer from GO to the finishing keystroke.
- **Bot / DNF WPM** = `wpm(progressChars, elapsedAtEndMs)`.
- Stored as float rounded to 2 decimals; displayed as `Math.round(wpm)` integer everywhere except the results "detail" line which shows 1 decimal.

### 5.2 Accuracy
```
accuracy = totalKeystrokes === 0 ? 100 : (correctKeystrokes / totalKeystrokes) * 100
```
- A **keystroke** is one character-insertion attempt (any printable character incl. space), including attempts blocked by the error cap (§6.3). Backspace, Ctrl+Backspace, Shift, arrows, etc. are not keystrokes.
- A keystroke is **correct** iff, at the moment it is typed, the current input has no error **and** the character equals the expected next character.
- Stored rounded to 2 decimals, displayed with 1 decimal: `97.3%`.

### 5.3 Progress %
```
progressPct = L === 0 ? 0 : (progressChars / L) * 100       // 0..100
```
Sushi x-position uses `progressPct` (DESIGN.md §6.2).

### 5.4 Finishing order
1. Finished racers are ranked by the order in which the server **accepted** their finish (server receive order). Place = number of previously accepted finishers + 1.
2. Not-finished racers at race end are "DNF", ranked after finishers by `progressChars` desc, then by join order asc.
3. Bots are ranked with the same rules as humans.
4. "Win" (profile stat) = place 1 in a race that had ≥ 2 racers (bots count).

### 5.5 Points (shown on results, not stored)
`points = round((L / 5) * (finalWpm / 60))` – a fun number; not used for ranking.

## 6. Typing rules (input model)

Implemented as a pure reducer in `packages/shared/src/engine.ts` (ARCHITECTURE.md §6).

### 6.1 Words
The passage is split into **segments**: each word plus its trailing single space (the last word has no trailing space). Example: `"Call me Ishmael."` → `["Call ", "me ", "Ishmael."]`.

### 6.2 Committed text and the input box
- `committed` = number of passage characters locked in (all fully completed segments).
- `input` = contents of the input box (the attempt at the current segment).
- When `input === currentSegment`, the segment is committed: `committed += currentSegment.length`, `input = ""`. For the last segment this means the race is finished.
- The space at the end of a segment must be typed to commit it.

### 6.3 Errors
- `input` is **error-free** iff `currentSegment.startsWith(input)`.
- On the first wrong character, the input enters error state: input box turns red, the passage characters covered by the wrong input are highlighted red (DESIGN.md §5).
- The player may continue typing wrong characters up to `MAX_ERROR_CHARS = 10` characters past the last correct character (`input.length <= correctPrefix + 10`). Further insertions are blocked (not added to `input`), counted as incorrect keystrokes, and the input box shakes.
- Progress never advances while in error state; the player must Backspace to the first wrong character and retype.
- Error input may run past the end of the current segment into the next word's characters visually (highlight continues across the space) but can never commit.

### 6.4 progressChars
`progressChars = committed + correctPrefixLength(input, currentSegment)`, where `correctPrefixLength` = number of leading characters of `input` that match `currentSegment`. This can go down when the player backspaces correct characters within the current segment, but never below `committed`.

### 6.5 Editing keys
| Key | Effect |
|---|---|
| Backspace | remove last char of `input`; no-op if `input` is empty (cannot edit committed words) |
| Ctrl+Backspace / Alt+Backspace (mac: Option+Backspace) | clear `input` entirely |
| Paste / drop / autocorrect replacement / multi-char insert | each inserted character is processed in order as a normal keystroke (newlines dropped) |
| Enter, Tab | ignored by the engine (Tab moves focus as normal; Esc handled by page) |
| Arrow keys, Home, End, mouse selection | caret is always forced to end of input; selection is collapsed |

### 6.6 Allowed characters
Passages are ASCII printable (`0x20`–`0x7E`) only, single spaces, no leading/trailing spaces, no newlines. Typed characters are compared exactly (case-sensitive). Smart quotes typed by OS keyboard layouts are **not** normalized (passages contain straight quotes only, which every US/UK layout produces).

## 7. Race rules and timings

| Constant | Value | Meaning |
|---|---|---|
| `PUBLIC_MAX_RACERS` | 5 | slots in a public race |
| `PUBLIC_MIN_RACERS` | 3 | bots fill up to this at countdown start |
| `PRIVATE_MAX_RACERS` | 10 | slots in a private room |
| `LOBBY_FILL_MS` | 8000 | public race waits this long after creation before countdown (or starts immediately when full) |
| `COUNTDOWN_MS` | 5000 | public and private countdown |
| `PRACTICE_COUNTDOWN_MS` | 3000 | practice countdown (client-only) |
| `LATE_JOIN_CUTOFF_MS` | 2000 | public: joining is closed when ≤ 2000 ms of countdown remain |
| `TICK_MS` | 100 | server broadcast interval during race |
| `PROGRESS_SEND_MS` | 100 | client sends progress at most every 100 ms |
| `RECONNECT_GRACE_MS` | 30000 | disconnected racer keeps slot this long |
| time limit | `clamp(L * 500, 60000, 240000)` ms | race ends at GO + limit; unfinished = DNF |
| `RESULTS_LINGER_MS` | 60000 | public race room closes 60 s after FINISHED |
| `PRIVATE_IDLE_CLOSE_MS` | 1800000 | private room deleted after 30 min with no humans connected |
| `MAX_ERROR_CHARS` | 10 | §6.3 |

- A race ends (→ `FINISHED`) when every human racer is finished or DNF, or the time limit passes. Bots still running at that moment become DNF.
- A public race with zero connected humans during `WAITING`/`COUNTDOWN` is deleted immediately.
- A public race in `RACING` whose humans have all left ends immediately (bots → DNF), and its results are still stored.

## 8. Edge cases

| # | Situation | Behaviour |
|---|---|---|
| E1 | Typo on the last character | Race not finished until corrected; timer keeps running. |
| E2 | Player types the last word correctly plus an extra space | The race finishes on the last correct character; the extra space is never processed (input locked at finish). |
| E3 | Backspace at start of a word | No-op; committed words are locked. |
| E4 | Typing before GO | Input is disabled (`readOnly`) until GO; keystrokes not counted. |
| E5 | Only 1 human in a public lobby | At fill timeout, 2 bots are added (3 racers). |
| E6 | Public lobby fills to 5 | Countdown starts immediately (no waiting for fill timer). |
| E7 | Human joins public race during countdown and race is full of bots | One bot is removed to make room (if > `LATE_JOIN_CUTOFF_MS` remain). |
| E8 | Player leaves during WAITING/COUNTDOWN | Removed from race, slot freed, others notified. |
| E9 | Player closes tab during RACING | Treated as disconnect; after 30 s grace → DNF; result stored as DNF with their progress. |
| E10 | Player clicks "Leave race" during RACING | Immediately DNF (no grace). |
| E11 | Same user opens two tabs and joins the same race | Second tab joins as the same racer and the first tab's socket is dropped from the race with `race:error {code:"REPLACED"}`. |
| E12 | Same user tries to join a second race while racing | Leaves the first (DNF if racing), then joins the second. |
| E13 | Clock skew between client and server | Countdown uses server `goAt` with the offset from clock sync; race duration is measured on the server, so client clocks don't matter (ARCHITECTURE.md §9.3). |
| E14 | Server restarts mid-race | In-memory races are lost; clients get `disconnect`, show "Connection lost. The race was cancelled." with "Back home". No results stored for that race. |
| E15 | Host leaves private room | Next earliest-joined connected human becomes host; if none, room waits up to 30 min then is deleted. |
| E16 | Private room host starts with only bots + themselves | Allowed (≥ 2 racers). |
| E17 | Paste | Pasted text is typed character by character (§6.5); no blocking, no message. |
| E18 | Implausibly fast result (e.g. 250 WPM) | Accepted and stored as is; there is no anti-cheat. |
| E19 | Guest signs up | Guest results reassigned; guest cookie cleared; display name becomes username. |
| E20 | Username differs only by case from existing | Rejected as taken. |
| E21 | Passage pool exhausted for "no repeats" | Random selection avoids the player's last 5 passages when possible; otherwise any active passage. |
| E22 | Window loses focus mid-race | Race continues; clicking anywhere on the race card refocuses the input; a hint "Click to keep typing" shows while unfocused. |
| E23 | Caps Lock on | Small "Caps Lock is on" warning under the input (from `KeyboardEvent.getModifierState("CapsLock")`). |
| E24 | Two players finish within the same tick | Place by server receive order (Socket.IO messages are processed sequentially). |

## 9. Decisions
| # | Decision | Rationale |
|---|---|---|
| P1 | Fully offline / on-prem: no email, no OAuth, no CDN, no analytics | Owner requirement |
| P2 | Username + password only; password reset via admin CLI | No email offline |
| P3 | Place = server acceptance order, not official duration | Matches what racers see live; simple |
| P4 | Bots are always labelled "BOT" | Honesty; no fake humans |
| P5 | Public race size 5, min 3 | Readable belt on a laptop screen, fast fills |
| P6 | Must-correct input model with input box (TypeRacer style) | Core gameplay reference |
| P7 | Practice results count in profile stats but never in leaderboards | Practice is less controlled |
| P8 | English only, ASCII passages | Owner choice; keeps comparison exact |
| P9 | No anti-cheat of any kind | Owner decision 2026-11-28; trusted LAN use |
