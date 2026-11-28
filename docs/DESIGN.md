# Sushi Racer – Visual and UX Design

Version 1.0 · 2026-11-28. All art is original and built from SVG/CSS primitives described here. No external images, icon fonts, or CDNs (the app must run offline).

## Contents
1. Brand
2. Design tokens
3. Core components
4. Screens (wireframes + states)
5. Text display behaviour
6. Belt, sushi movement and animations
7. Sushi character SVG specs
8. Responsive behaviour
9. Accessibility
10. Decisions

---

## 1. Brand

### 1.1 Name and logo
- **Wordmark**: "Sushi Racer" set in Fredoka 700, `--color-text`; the letter **i** in "Sushi" has its dot replaced by a small salmon-coloured circle (`--color-primary`).
- **Icon** (`<LogoIcon/>`, also the favicon): a salmon nigiri (§7.3 piece `salmon-nigiri`, without face) tilted −8°, with three horizontal speed lines to its left: rects 10×2.5, 7×2.5, 12×2.5 at x=0, y=18/24/30 (in a 64×48 viewBox, nigiri shifted +10 x), fill `--color-primary`, radius 1.25.
- Header logo = icon 32×24 + wordmark 22 px, gap 8 px. Favicon = `apps/web/public/favicon.svg` with the icon only (fixed light colours).

### 1.2 Tone of voice
Warm, playful, short. Food puns are welcome but at most one per screen. Japanese food words (nigiri, maki, itadakimasu, omakase) are used respectfully and always where the meaning is obvious from context. Never mock anyone; error messages are plain and helpful first, cute second.

### 1.3 Taglines (use exactly these strings)
- Home hero: **"Type fast. Eat first."**
- Home sub-line: "Race your sushi down the belt by typing real classic texts. No signup needed."
- Practice header: "Omakase practice: just you and the belt."
- Private room header: "Your table is ready."
- Results, 1st place: "Itadakimasu! First to the counter."
- Results, other place: "Fresh off the belt: you placed {ordinal}."
- Results, DNF: "Still rolling… you didn't finish this one."
- Empty leaderboard: "The counter is empty. Be the first to get served!"
- 404: "This plate went around the belt and never came back."

## 2. Design tokens

### 2.1 Colours
All colours are CSS custom properties defined in `apps/web/src/styles/tokens.css` and exposed to Tailwind v4 via `@theme` (ARCHITECTURE.md §3.3). Dark mode = `.dark` class on `<html>`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--color-bg` | `#FFF8EE` | `#121614` | page background ("rice paper") |
| `--color-surface` | `#FFFFFF` | `#1C2220` | cards |
| `--color-surface-2` | `#F6EEDF` | `#252D2A` | subtle fills, own lane highlight, table stripes |
| `--color-border` | `#E6DAC6` | `#34403B` | 1px borders |
| `--color-text` | `#1F2A24` | `#F4EEE3` | body text (nori / rice) |
| `--color-text-muted` | `#6B6358` | `#A89F92` | secondary text |
| `--color-primary` | `#FF7A59` | `#FF8A6B` | primary button bg, caret, accents |
| `--color-primary-hover` | `#FF8F73` | `#FF9F85` | primary hover |
| `--color-on-primary` | `#1F2A24` | `#1F2A24` | text on primary bg (contrast 5.8:1) |
| `--color-link` | `#B23A1E` | `#FF9F85` | links, text accents (≥ 5.5:1 on bg) |
| `--color-correct` | `#2F6B12` | `#9BD45A` | typed-correct characters |
| `--color-error` | `#C21F3A` | `#FF6B81` | error text, error borders |
| `--color-error-bg` | `#FFD9DE` | `#4A1A24` | error highlight bg (error on error-bg ≥ 4.5:1) |
| `--color-success` | `#7FB539` | `#7FB539` | "Go!", success badges (non-text) |
| `--color-warning-bg` | `#FFF1C2` | `#3D3416` | caps-lock / spectator banners |
| `--color-belt` | `#3C4448` | `#2C3235` | conveyor belt band |
| `--color-belt-slat` | `#4E585D` | `#3B4246` | moving slats |
| `--color-belt-edge` | `#2A3033` | `#1E2224` | belt top/bottom rails |
| `--color-wood` | `#B07A47` | `#8E6139` | chef's counter |
| `--color-wood-dark` | `#8A5A31` | `#6B4527` | counter edge/grain |
| `--color-noren` | `#2D4A7A` | `#3A5C94` | curtain above counter |
| `--color-focus` | `#2D6CDF` | `#7AA7FF` | focus ring |

Food colours (same in both modes, used only inside sushi SVGs): rice `#FFFDF7`, rice-shadow `#E8DFCF`, nori `#1B2620`, salmon `#FF8A65`, salmon-stripe `#FFE3D6`, tuna `#D8344A`, tamago `#F6C744`, tamago-light `#FADB7A`, ebi `#FF9E6B`, ebi-stripe `#FFD3BD`, ebi-tail `#E8573A`, cucumber `#6DBE45`, ikura `#FF5A36`, unagi `#8B4A2B`, unagi-glaze `#C27A4A`, inari `#D9A05B`, inari-dark `#B57E3E`, face `#1F2A24`, blush `#FF9AA2`.

Plate rim colours by lane slot (slot = join order index): `0 #FF7A59`, `1 #4C9BE8`, `2 #7FB539`, `3 #F6C744`, `4 #A77BDB`, `5 #2EC4B6`, `6 #E85D9A`, `7 #8D6E63`, `8 #5C6BC0`, `9 #9E9E9E`. Plate inner: `#FFFFFF` light / `#E9E4DA` dark.

### 2.2 Typography
Self-hosted via npm `@fontsource` packages (no Google CDN at runtime):
| Role | Family | Package | Weights | Sizes |
|---|---|---|---|---|
| Display (logo, headings, big numbers) | Fredoka | `@fontsource/fredoka` | 600, 700 | h1 40/48, h2 28/36, h3 20/28, big-number 56/64 |
| UI | Inter | `@fontsource/inter` | 400, 500, 600, 700 | body 16/24, small 14/20, tiny 12/16 |
| Passage + input | JetBrains Mono | `@fontsource/jetbrains-mono` | 400, 500 | passage 22/38 (≥ 640 px), 18/30 (< 640 px); input 20/28 |

Fallback stacks: Fredoka → `"Fredoka", "Trebuchet MS", system-ui, sans-serif`; Inter → `"Inter", system-ui, -apple-system, "Segoe UI", sans-serif`; mono → `"JetBrains Mono", ui-monospace, Consolas, monospace`. Numbers in stat tiles use `font-variant-numeric: tabular-nums`.

### 2.3 Spacing, radii, shadows, motion
- Spacing: Tailwind default 4 px scale. Page gutter 16 px (< 640), 24 px (≥ 640), 32 px (≥ 1024). Max content width 1120 px. Card padding 24 px (16 px < 640). Vertical gap between cards 24 px.
- Radii: `--radius-sm 6px` (badges, inputs inner), `--radius-md 10px` (buttons, inputs), `--radius-lg 16px` (cards), `--radius-xl 24px` (hero, dialogs), `--radius-full 9999px` (pills, avatars).
- Shadows (light): `--shadow-card: 0 1px 2px rgb(31 42 36 / .06), 0 4px 12px rgb(31 42 36 / .08)`; `--shadow-raised: 0 2px 4px rgb(31 42 36 / .08), 0 12px 28px rgb(31 42 36 / .14)`. Dark: same geometry with `rgb(0 0 0 / .35)` and `rgb(0 0 0 / .5)`.
- Focus ring: `outline: 3px solid var(--color-focus); outline-offset: 2px` on `:focus-visible` for every interactive element.
- Motion durations: `--dur-fast 120ms`, `--dur-base 200ms`, `--dur-slow 400ms`; easing `--ease-out: cubic-bezier(.2,.8,.2,1)`, `--ease-spring: cubic-bezier(.34,1.56,.64,1)`.
- z-index: header 20, toast 50, overlay (countdown) 30, dialog 40.

## 3. Core components
All in `apps/web/src/components/ui/`.

| Component | Spec |
|---|---|
| `Button` | variants `primary` (bg primary, text on-primary, 600 weight), `secondary` (bg surface, 1px border, text), `ghost` (transparent, text link colour), `danger` (bg error, white text). Sizes `md` h-10 px-4 text-16, `lg` h-12 px-6 text-18. Radius md. Hover: primary-hover / surface-2. Active: translateY(1px). Disabled: opacity .5, cursor not-allowed. Loading: spinner 16 px replaces leading icon, label stays. |
| `Card` | bg surface, radius lg, shadow card, 1px border `--color-border`, padding 24. |
| `TextField` | label (14/20, 500) above; input h-10 radius md border; error text 14 px `--color-error` below with `aria-describedby`. |
| `Badge` | pill, 12/16, 600, uppercase, px-2 py-0.5. Variants: `bot` (surface-2 bg, muted text, text "BOT"), `host` (tamago bg `#F6C744`, nori text, "HOST" + crown), `you` (primary bg, on-primary text, "YOU"), `place` (see §6.5), `dnf` (surface-2 bg, muted text, "DNF"). |
| `Toast` | bottom-center, max-width 420, surface bg, raised shadow, radius md, 14 px, auto-dismiss 3500 ms, `role="status"`. |
| `StatTile` | label tiny uppercase muted; value big-number Fredoka tabular. |
| `Header` | h-16, bg surface, bottom border. Left: logo link to `/`. Center (≥ 768): nav links "Race", "Practice", "Leaderboard". Right: theme toggle (sun/moon SVG button, `aria-label="Switch to dark theme"`/"light"), then either "Log in" ghost + "Sign up" secondary, or user chip (sushi mini avatar 24 px + username) opening a menu: "Profile", "Log out". Guests show chip "Guest Wasabi 482" with menu "Choose sushi", "Sign up to save stats". < 768: nav collapses to a hamburger opening a sheet with the same links. |
| `Footer` | 14 px muted, centered: "Sushi Racer · Passages are public-domain classics · Runs on your own server". |
| `SushiAvatar` | renders a sushi SVG (§7) at given size with plate rim colour. |

## 4. Screens
Routes in parentheses. Each wireframe is at 1280 px wide unless noted. `[ ]` = button, `( )` = toggle/tab, `___` = input.

### 4.1 Home (`/`)
```
+--------------------------------------------------------------------------+
| [logo] Sushi Racer        Race  Practice  Leaderboard     (☾)  Log in [Sign up] |
+--------------------------------------------------------------------------+
|                                                                          |
|   Type fast. Eat first.                       +------------------------+ |
|   Race your sushi down the belt by typing     |  ~~~ animated belt ~~~ | |
|   real classic texts. No signup needed.       |  🍣→   🍙→      ▐counter| |
|                                               +------------------------+ |
|   [  Race now  ] (primary lg)                                            |
|   [ Race friends ] [ Practice ]  (secondary lg)                          |
|                                                                          |
|   Have a room code?  [ ABC234 ____ ] [ Join ]                            |
|                                                                          |
| +------------------+ +------------------+ +------------------+           |
| | Live now         | | Your stats       | | How it works     |           |
| | 3 races running  | | Avg 54 WPM       | | 1. Type the text |           |
| | 11 racers online | | Best 71 WPM      | | 2. Fix typos     |           |
| |                  | | [View profile]   | | 3. Reach counter |           |
| +------------------+ +------------------+ +------------------+           |
+--------------------------------------------------------------------------+
| footer                                                                   |
```
Elements:
- Hero left column (h1 + sub-line + buttons); right column = `<HeroBelt/>`: a 3-lane decorative track (§6) with three sushi auto-moving at 30/45/60 % speed loops (each loops 0→100 % in 8 s / 6 s / 4.5 s, then restart). Hidden < 768 px. With reduced motion: static at 20/50/80 %.
- "Race now" → navigate `/race` (matchmaking starts there). On spectator devices (§8) the button text becomes "Watch a live race".
- "Race friends" → `POST`-equivalent socket `room:create`, then navigate `/r/<code>`. While waiting: loading state.
- "Practice" → `/practice`.
- Room code field: 6 chars, auto-uppercase, allowed `ABCDEFGHJKMNPQRSTUVWXYZ23456789`; invalid chars are dropped on input; Join enabled when 6 chars; → `/r/<code>`.
- "Live now" card: from `GET /api/stats/live` every 10 s (`{ racesRunning, racersOnline }`).
- "Your stats" card: guest → "Sign up to keep your stats forever. [Sign up]" ; user → avg last-10, best, link to profile. Empty (0 races): "No races yet. Your first plate is waiting!"
- Error state: if API unreachable, "Live now" shows "Kitchen is offline. Retrying…".

### 4.2 Lobby / Waiting (public `/race`, private `/r/:code`)
Public:
```
+--------------------------------------------------------------------------+
| header                                                                   |
+--------------------------------------------------------------------------+
| Public race · Waiting for racers…          Starting in 6s   [ Leave ]    |
| +----------------------------------------------------------------------+ |
| | Wasabi482 (you) |=belt slow==================================|COUNTER| |
| | sakura_kid      |=belt slow==================================|  ▐▐▐  | |
| | ·  empty slot   |- - - - - - - - - - - - - - - - - - - - - - |       | |
| +----------------------------------------------------------------------+ |
| Tip: You must fix a typo before you can keep going.                      |
+--------------------------------------------------------------------------+
```
- Title line left: "Public race · Waiting for racers…"; right: "Starting in {n}s" (seconds until fill timer ends, from server `fillEndsAt`), `[Leave]` secondary → leaves and navigates `/`.
- Track shows filled lanes (sushi parked at 0 %) and empty slots up to max as dashed outlines (`border: 2px dashed var(--color-border)`, label "· empty slot" muted). Public shows 5 lanes, private shows filled lanes + 1 empty slot (max 10).
- Below the track: rotating tip (changes every 6 s) from this list: "You must fix a typo before you can keep going.", "Ctrl+Backspace clears the whole word.", "Press Esc in practice to get a new text.", "Accuracy counts every key you press.", "Bots are labelled BOT. They never pretend to be people."
- States: `connecting` (spinner + "Finding a table…"), `waiting`, `error` ("Couldn't join a race. [Try again]").

Private (Invite / room lobby, §4.7 shows the invite panel) adds: host controls and the invite panel above the track.

### 4.3 Countdown (same route, state COUNTDOWN)
```
| Public race · Get ready!                                   [ Leave ]     |
| +----------------------------------------------------------------------+ |
| | lanes ......................(belt slow)..........................     | |
| |                      +-----------+                                    | |
| |                      |     3     |   <- plate-shaped overlay          | |
| |                      +-----------+                                    | |
| +----------------------------------------------------------------------+ |
| +----------------------------------------------------------------------+ |
| | passage text (visible, dimmed opacity .55)                           | |
| | [ input disabled: "Get ready…" placeholder ]                         | |
| +----------------------------------------------------------------------+ |
```
- Overlay centered over the track: circle 160 px, bg surface, 8 px border `--color-primary`, raised shadow; number Fredoka 700 96 px. Shows `ceil(msLeft/1000)` → "3", "2", "1" for the last 3 s; for 5 and 4 shows the same style. At 0 shows "Go!" in `--color-success` for 600 ms then overlay fades out (200 ms).
- Passage visible at opacity .55 so players can read ahead; input `readOnly`, placeholder "Get ready…".
- Screen reader: `aria-live="assertive"` region announces "Race starts in 3", "2", "1", "Go!".

### 4.4 Race (state RACING)
```
| Public race · Racing                    0:23   [ Leave race ]            |
| +----------------------------------------------------------------------+ |
| | Wasabi482 (you) |==>>==>>==[🍣]>>==>>==>>==>>==>>==>>==>>==|COUNTER| 48| |
| | sakura_kid      |==>>==>>==>>==>>==[🍙]>>==>>==>>==>>==>>==|  ▐▐▐  | 61| |
| | Kappa Chan  BOT |==>>==[🥚]>>==>>==>>==>>==>>==>>==>>==>>==|       | 39| |
| +----------------------------------------------------------------------+ |
| +----------------------------------------------------------------------+ |
| | It is a truth universally acknowledged, that a single man in          | |
| | possession of a good fortune, must be in want of a wife. However ...  | |
| |  (typed = green, current word underlined, caret, errors red)          | |
| | +------------------------------------------------------------------+ | |
| | | possess_                                                          | | |
| | +------------------------------------------------------------------+ | |
| | Caps Lock is on (only when true)                                     | |
| | 48 WPM   ·   96.4% accuracy   ·   31%                                | |
| +----------------------------------------------------------------------+ |
| Pride and Prejudice — Jane Austen (1813)                                 |
```
Elements:
- Status line: mode label, elapsed timer `m:ss` (tabular), `[Leave race]` (secondary; confirm dialog "Leave this race? You'll be marked DNF." [Stay] [Leave]).
- Track (§6): lane grid columns `[label 160px][belt 1fr][counter 72px][wpm 48px]`. Label: sushi mini avatar 20 px + name (truncate with ellipsis) + badges (YOU/BOT/HOST). WPM column: live WPM integer (tabular), `--color-text-muted`; replaced by place badge once finished.
- Own lane: bg `--color-surface-2`, name 600 weight, a small down-pointing triangle 8×6 `--color-primary` above own sushi.
- Passage card (`<TypingPanel/>`): passage text (§5), input field, caps-lock warning, live stats line `{wpm} WPM · {acc}% accuracy · {pct}%`.
- Input field: full width, h-14, mono 20 px, radius md, 2px border `--color-border`; focus border `--color-primary`. Error state: border `--color-error`, bg `--color-error-bg`, text `--color-error`. Attributes: `autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" aria-label="Type the passage here"`.
- Attribution line under the card: "{title} — {author} ({year})", muted 14 px.
- Unfocused state: when input loses focus during RACING, show overlay on the passage card (bg surface 80 % opacity) with "Click here or press any key to keep typing"; click or key refocuses.
- Finished-self state: input replaced by a success line "Finished! 3rd place · 52 WPM" while waiting for others; the track keeps updating.

### 4.5 Results (state FINISHED)
```
| Public race · Results                                                    |
| +-------------------------------+  +-----------------------------------+ |
| |  Itadakimasu! First to the    |  |  #  Racer            WPM  Acc  Time| |
| |  counter.                     |  |  1  🍣 Wasabi482 YOU  64  97.1 0:41| |
| |  [1st badge]                  |  |  2  🍙 sakura_kid     61  98.0 0:43| |
| |   64 WPM   97.1%   0:41       |  |  3  🥚 Kappa Chan BOT 44  —    1:00| |
| |  points 48                    |  |  —  🍤 tuna_fan      DNF  —   (31%)| |
| |  [ Race again ] [ Home ]      |  +-----------------------------------+ |
| +-------------------------------+                                        |
| +----------------------------------------------------------------------+ |
| | You typed: Pride and Prejudice — Jane Austen (1813)                  | |
| | Passage text in full (all green)                                      | |
| | Guest? "Sign up to save this race to a profile." [Sign up]            | |
| +----------------------------------------------------------------------+ |
```
- Left summary card: headline taglines per §1.3; place badge (§6.5) 64 px; StatTiles WPM / Accuracy / Time; "points {n}" small muted; buttons: public → `[Race again]` (primary, joins a new public race) + `[Home]` (secondary). Private → host: `[Race again]` (sends `room:rematch`); non-host: disabled button "Waiting for host…".
- Right table: columns `#`, racer (avatar + name + badges), WPM (integer), Acc (1 decimal or "—" for bots), Time `m:ss` (finish duration; DNF shows progress `(31%)`), rows sorted by §PRD 5.4. Rows of racers still typing (results can arrive before race end) show "typing…" in muted italic and update live.
- Keyboard: on entering FINISHED, focus moves to the primary button; `Enter` triggers it.
- The belt track remains visible above the results card (finished sushi on the counter) – the wireframe omits it for brevity; order on page: status line, track, results row, passage card.

### 4.6 Practice (`/practice`)
Same layout as Race with these differences:
- Status line: "Omakase practice: just you and the belt." + timer + `[New text (Esc)]`.
- Track has exactly 1 lane (you). No WPM column for others.
- Countdown 3 s (client-side), same overlay.
- Results: summary card with `[Practice again]` (primary, new passage), `[Retry this text]` (secondary), `[Race others]` (ghost → `/race`). No table.
- Saving: after finish, show a small line "Saved to your profile ✓" (or "Couldn't save: {reason}" in error colour) when `POST /api/practice/results` returns.

### 4.7 Private race invite (`/r/:code`, state WAITING)
```
| Your table is ready.                                                      |
| +----------------------------------------------------------------------+ |
| |  Invite friends                                                       | |
| |  Link:  http://192.168.1.20:3000/r/ABC234   [ Copy link ]             | |
| |  Code:  A B C 2 3 4  (Fredoka 32, letter-spaced)  [ Copy code ]       | |
| |  Friends on the same network can open the link or type the code on   | |
| |  the home page.                                                       | |
| +----------------------------------------------------------------------+ |
| Racers (3/10)                     host: [ Add bot ] [ Start race ]       |
| +----------------------------------------------------------------------+ |
| | 👑 Wasabi482 (you) HOST |=belt slow=================|COUNTER|        | |
| | sakura_kid              |=belt slow=================|       |        | |
| | Kappa Chan BOT  [×]     |=belt slow=================|       |        | |
| | · empty slot            |- - - - - - - - - - - - - -|       |        | |
| +----------------------------------------------------------------------+ |
| Non-host sees: "Waiting for the host to start the race…"                 |
```
- Link uses `window.location.origin + "/r/" + code` (works with LAN IPs). "Copy link" uses `navigator.clipboard.writeText` when available, else selects the text in a read-only input and calls `document.execCommand("copy")`; button label changes to "Copied!" for 1500 ms.
- Host controls: `[Add bot]` (secondary; disabled at 10 racers), `[Start race]` (primary; disabled with tooltip "Need at least 2 racers" when < 2), bot rows show `[×]` ghost button `aria-label="Remove bot {name}"`.
- Room not found state: Card with "Room not found. It may have closed after 30 minutes of inactivity." + `[Back home]`.
- Room full: "This table is full (10/10)." + `[Back home]`.

### 4.8 Login / Signup (`/login`, `/signup`)
```
|                  +--------------------------------+                       |
|                  |  [logo icon 48px]              |                       |
|                  |  Welcome back                  |  (Signup: "Grab a seat at the counter") |
|                  |  Username  [______________]    |                       |
|                  |  Password  [______________] 👁 |                       |
|                  |  (Signup) Confirm [_________]  |                       |
|                  |  (Signup) Pick your sushi:     |                       |
|                  |   [🍣][🍙][🥚][🍤][🥒][🔴][🐍][🟫] (radio grid)        |
|                  |  [ Log in ] (primary, full)    |                       |
|                  |  No account? Sign up           |                       |
|                  |  Guest results will be moved to your new account (signup, guests only) |
|                  +--------------------------------+                       |
```
- Card max-width 420, centered, margin-top 64.
- Password field has show/hide toggle button (`aria-label="Show password"`/"Hide password").
- Sushi picker: radio group (`role="radiogroup"`), 8 options as 56 px avatar buttons, selected has 3 px `--color-primary` ring; arrow keys move selection.
- Validation per PRD US-05 AC2, shown inline on blur and on submit; server errors shown above the button in an error box (`role="alert"`).
- Submit loading state: button spinner, fields disabled. Success → navigate to `?next=` param or `/`.
- Already logged in visiting `/login` → redirect `/`.

### 4.9 Profile (`/u/:username`)
```
| +---------------------------------------------------------------------+ |
| | [sushi avatar 96px]  sakura_kid                    [Edit sushi] (own)| |
| | Joined Nov 2026 · 142 races · 37 wins                                | |
| +---------------------------------------------------------------------+ |
| | Avg (last 10) | Avg (all) | Best race | Accuracy | Practice races   | |
| |     61        |    57     |    78     |  96.8%   |      23          | |
| +---------------------------------------------------------------------+ |
| | WPM history (last 50)                                                | |
| |  80 ┤        •      •                                                | |
| |  60 ┤   •  •   • •    ○  •                                           | |
| |  40 ┤ •                                                              | |
| |     └────────────────────────────── oldest → newest                  | |
| +---------------------------------------------------------------------+ |
| | Recent races                                                         | |
| | Date        Mode     Place  WPM  Acc   Passage                       | |
| | Nov 27 14:02 Public   2/5    61  98.0  Pride and Prejudice           | |
| +---------------------------------------------------------------------+ |
```
- Stat tiles row (5 tiles, wraps to 2 columns < 640).
- Chart `<WpmChart/>`: hand-written SVG, width 100 %, height 220. Y axis from 0 to `ceil(max/20)*20` with gridlines every 20 WPM (`--color-border`, 1 px). Points: race = filled circle r=4 `--color-primary`; practice = hollow circle r=4 stroke 2 `--color-primary`; connecting polyline stroke 2 `--color-primary` opacity .4. Hover/focus on a point shows tooltip "{wpm} WPM · {date} · {mode}". Points are focusable (`tabindex=0`, `aria-label` same text). Empty: "No races yet."
- Recent races: last 20 results, table; DNF rows show "DNF" in the place column and the WPM at the moment the race ended.
- Not found: "No racer named {username}." + `[Back home]`.
- Edit sushi (own profile): dialog with the picker of §4.8 + `[Save]`.

### 4.10 Leaderboard (`/leaderboard`)
```
| Leaderboard                                                              |
| ( Best race | Average (last 10) )        ( All time | Last 7 days )      |
| +----------------------------------------------------------------------+ |
| |  #   Racer                 WPM    Acc     Races                      | |
| | 🥇1  🍣 speedy_salmon       112   98.2%    310                        | |
| | 🥈2  🍙 maki_master         104   97.5%    221                        | |
| | 🥉3  ...                                                              | |
| |  ...  (50 rows, own row bg surface-2)                                 | |
| +----------------------------------------------------------------------+ |
| | 87   🥒 you_user (you)       58   96.1%     42   (sticky, if not top50)| |
```
- Tabs are `role="tablist"` buttons; selection stored in URL query `?board=best|avg&period=all|week`.
- Ranks 1–3 show medal discs (circle 20 px, gold `#E6B422`, silver `#B8C0C8`, bronze `#C47F45`) with number inside.
- Loading: 10 skeleton rows (surface-2 bars, pulse animation unless reduced motion). Empty: tagline from §1.3.

### 4.11 Other states
- Global connection banner (any race/room page): when socket disconnects, a top banner (warning-bg) "Reconnecting…" with spinner; on reconnect toast "Reconnected"; after 30 s failure: "Connection lost. [Reload]".
- 404 page: tagline + `[Back home]`, with a single sushi (`inari`) spinning slowly on a plate (static with reduced motion).

### 4.12 Typing report (race and practice results)
Added 2026-11-28 at the owner's request. Implemented in `apps/web/src/components/race/TypingReport.tsx` + `lib/typingAnalysis.ts`; data is recorded locally by `useTypingEngine` and never sent to the server.
- **When:** once your engine is finished, the passage card shows the report instead of the all-green passage, both in races and in practice.
- **Recording:** `reachedAt[i]` = ms since GO when passage char *i* was first typed correctly. Per-key attempts are counted against the **expected** character, and only for keystrokes typed while the input had no error (cascading error keystrokes are ignored).
- **Speed heatmap:** each word's WPM = `len/5 / ((reachedAt[end-1] − reachedAt[start-1]) / 60000)` (the first word measures from GO). Colour = `hsl(t·120, 75%, 34%)` light / `hsl(t·120, 70%, 66%)` dark, where *t* ∈ [0,1] scales the race's own 10th–90th percentile WPM range (widened to at least ±15 % around the median). Each word has `title="{n} WPM"`. A legend "Slower ▬ Faster" sits below the text, and a sr-only line names the fastest and slowest words.
- **Speed over time** (added 2026-11-28; `components/race/SpeedGraph.tsx`, between the heatmap and the keyboard): hand-written SVG, height 200. Line (`--color-primary`, 2.5 px) = WPM over the previous 3 s, sampled from 1 s after the start every ≥ 500 ms (about 100 samples at most), ending at the finishing keystroke. Dashed muted line = the average. Y gridlines every 20 WPM, widened to stay at about 8; X labels start / middle / end as `m:ss`. Pointer or arrow keys (Home/End) pick a sample, shown as "0:12 · 64 WPM". The `aria-label` gives average, fastest and slowest. After a reload the graph covers only the part typed since.
- **Keyboard:** US QWERTY rows (number row, Q, A, Z rows, Space). Characters map to physical keys (uppercase → letter key, shifted symbols → their base key, `"` → `'`). Key fill = `hsl(t·120, 70%, 84%)` light / `hsl(t·120, 45%, 28%)` dark, by average ms per correct character on that key (char 0 is excluded because it includes reaction time; same percentile scaling, inverted). Each key shows its label and error % (`errors / attempts`). Unused keys are greyed (surface-2, opacity .6). Every key has `aria-label`/`title`, e.g. "S: 24 presses, 1 missed (4%), 180 ms average". Caption: "Colour = your average speed on that key. Number = how often you missed it."

## 5. Text display behaviour
Component: `<PassageText text committed input />` in `apps/web/src/components/race/PassageText.tsx`.

Rendering: the passage is rendered as one `<span>` per character inside `<p class="font-mono">` grouped into word `<span class="whitespace-nowrap">` wrappers so words never break across lines. Character classes (exact):

| Character state | Condition (index `i`) | Style |
|---|---|---|
| typed-correct | `i < progressChars` | `color: var(--color-correct)` |
| error | `progressChars <= i < committed + input.length` (only when input has an error) | `color: var(--color-error); background: var(--color-error-bg); border-radius: 2px`. A space in error renders as a visible `·` middle dot with the same colours. |
| current | `i === committed + input.length` when no error, else `i === progressChars` | the caret sits before this character (see caret) |
| current word | chars of the current segment (excluding its trailing space) | `text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 6px; text-decoration-color: var(--color-text-muted)` |
| untyped | everything else | `color: var(--color-text)` |
| before GO | all | `opacity: .55` |

Caret: an absolutely positioned 2 px wide × 1.2 em bar, `background: var(--color-primary)`, positioned at the left edge of the current character's span (measured with `offsetLeft/offsetTop` of the span via a ref; recomputed on every render and on resize). It is one element that stays mounted and glides along a line with `transition: transform <ms> linear`, where `<ms>` is the time since the previous move clamped to 80–160, so its speed follows the typing; it jumps without animation to a new line or a new passage (none with reduced motion). Blinks (`opacity 1 → 0`, `steps(1)`, 1 s period) only when no key was pressed in the last 600 ms; solid while typing. At error the caret sits at the first wrong character and turns `--color-error`.

Error feedback: on the transition from no-error to error, the input box shakes (`translateX` 0, −4, 4, −2, 0 px over 150 ms; skipped with reduced motion). Blocked inserts (error cap reached) re-trigger the shake.

Auto-scroll: the passage area has max-height of 4 lines (4 × 38 px) with `overflow: hidden`; when the caret's line index ≥ 2, the inner text translates up by one line height per extra line (smooth 120 ms) so the current line is always the 2nd visible line.

Finished: all characters typed-correct, caret hidden.

## 6. Belt, sushi movement and animations

### 6.1 Track structure (`<Track lanes state />`)
- Container: radius lg, bg `--color-surface`, 1px border, padding 12, CSS grid rows of lanes with 8 px gap.
- Lane height 56 px. Belt band: height 36 px, vertically centred, bg `--color-belt`, top and bottom 3 px rails `--color-belt-edge`, radius 6.
- Slats: `background-image: repeating-linear-gradient(90deg, var(--color-belt-slat) 0 3px, transparent 3px 24px)`.
- Chef's counter: one element spanning all lanes in the counter column: bg `--color-wood`, left border 4 px `--color-wood-dark`, radius 0 8 8 0, wood grain = 3 horizontal 1 px lines `--color-wood-dark` at 30/55/80 % height opacity .4. On top a **noren** curtain: 3 rectangles 20×18 px `--color-noren` with 2 px gaps, hanging from a 4 px rod `--color-wood-dark`, at the top of the counter; centre panel has a white circle 8 px (rice motif). Under the noren, the text "COUNTER" is **not** rendered (visual only); `aria-hidden`.
- Empty slot lane: belt replaced by 2 px dashed border box, no animation.

### 6.2 Sushi position
- Sushi element: 56 × 42 px (SVG viewBox 64×48 scaled), absolutely positioned in the belt area, bottom aligned to belt centre so the plate sits on the belt.
- `x = (progressPct / 100) * (beltWidth - 56)` px, applied as `transform: translateX(x px)`.
- Transition: other racers `transform 200ms linear` (smooths 100 ms ticks); own sushi `transform 80ms linear`.
- On finish the sushi moves to `x = beltWidth - 28` (half on the counter) with `400ms var(--ease-spring)`.

### 6.3 Belt movement
| State | Slat animation (`background-position-x` 0 → 24 px, linear, infinite) |
|---|---|
| WAITING / COUNTDOWN | 2.4 s per cycle |
| RACING | 0.6 s per cycle |
| FINISHED | paused |
| Reduced motion | no animation in any state |

### 6.4 Sushi states
| State | Visual |
|---|---|
| parked (waiting) | x=0, no animation |
| racing | bob: `translateY(0 → -1.5px)`, 400 ms ease-in-out alternate infinite, applied on an inner wrapper (so it doesn't conflict with translateX) |
| disconnected | `opacity .45; filter: grayscale(1)`; badge "zzz" (tiny, muted) top-right of sushi |
| finished | on counter, place badge above sushi (§6.5) |
| DNF | opacity .6, badge "DNF" |
### 6.5 Place badge
Circle 22 px (64 px in results card), Fredoka 700, text = ordinal number "1", "2"…; 1st gold `#E6B422`, 2nd silver `#B8C0C8`, 3rd bronze `#C47F45`, others `--color-surface-2` with `--color-text`. Appears with `scale(0) → scale(1)` 400 ms `--ease-spring`. Ordinal suffix shown only in results card text ("1st", "2nd", "3rd", "4th"…).

### 6.6 Countdown animation
Each time the number changes: number `scale(1.25) opacity 0 → scale(1) opacity 1` over 300 ms `--ease-out`. "Go!": `scale(.8) → scale(1.1) → scale(1)` 400 ms then overlay `opacity → 0` 200 ms. Reduced motion: instant swaps, overlay disappears without fade.

### 6.7 Finish celebration
- Own sushi: two hops (`translateY 0 → -12px → 0`, 300 ms each, `--ease-out`) as it lands on the counter.
- Confetti (only if own place ≤ 3): 24 absolutely positioned particles spawned at the own sushi's counter position inside the track container (`overflow: visible` on a wrapper; particles `pointer-events: none`): 10 rice grains (ellipse 6×10 `#FFFDF7` with 1 px `#E8DFCF` border), 8 sesame seeds (ellipse 3×5 `#1F2A24`), 6 nori squares (6×6 `#1B2620`) . Each: random dx ∈ [−120, 120] px, peak dy −80 to −140 px then fall to +160 px, rotate random ∈ [−360, 360] deg, duration 1200 ms, delay random 0–150 ms, via the Web Animations API; element removed on finish.
- Reduced motion: no hops, no confetti; the place badge appears without scaling.

## 7. Sushi character SVG specs
File: `apps/web/src/components/sushi/Sushi.tsx` exporting `<Sushi kind rim size face? />`. All pieces share viewBox `0 0 64 48`, drawn in this order: plate → piece → face. Use the food colours of §2.1 (hard-coded hex, same in both themes). Stroke widths are in viewBox units.

Sushi kinds (string ids, also in `packages/shared/src/constants.ts` as `SUSHI_KINDS`): `salmon-nigiri`, `tuna-maki`, `tamago`, `ebi-nigiri`, `kappa-maki`, `ikura-gunkan`, `unagi-nigiri`, `inari`. Display names: "Salmon Nigiri", "Tuna Maki", "Tamago", "Ebi Nigiri", "Kappa Maki", "Ikura Gunkan", "Unagi Nigiri", "Inari".

### 7.1 Plate (all kinds)
- Rim: `<ellipse cx=32 cy=41 rx=30 ry=6.5 fill={rim}/>`
- Inner: `<ellipse cx=32 cy=40 rx=24 ry=4.5 fill="#FFFFFF"/>` (dark theme: `#E9E4DA`, pass via prop `plateInner`).

### 7.2 Face (parameterised by eye centre y = `ey`, eye x positions `ex1`, `ex2`, colour `fc`, default `#1F2A24`)
- Eyes: `<circle cx=ex1 cy=ey r=2 fill=fc/>`, `<circle cx=ex2 cy=ey r=2 fill=fc/>`
- Eye shine: `<circle cx=ex1-0.6 cy=ey-0.7 r=0.7 fill="#FFFFFF"/>` and same for ex2 (omit when `fc` is light).
- Smile: `<path d="M{mx-3} {ey+3.5} Q{mx} {ey+6.5} {mx+3} {ey+3.5}" stroke=fc stroke-width=1.6 fill="none" stroke-linecap="round"/>` where `mx = (ex1+ex2)/2`.
- Blush: `<ellipse cx=ex1-4 cy=ey+3.5 rx=2.2 ry=1.3 fill="#FF9AA2" opacity=.7/>` and `cx=ex2+4`.
- `face={false}` hides all face parts (logo usage).

### 7.3 Pieces
Common **rice block** (nigiri types): `<rect x=10 y=22 width=44 height=17 rx=8 fill="#FFFDF7" stroke="#E8DFCF" stroke-width=1/>`.

1. **salmon-nigiri**: rice block; fish `<path d="M8 26 Q10 11 32 11 Q54 11 56 26 Q54 31 32 31 Q10 31 8 26 Z" fill="#FF8A65"/>`; stripes (stroke `#FFE3D6`, width 2, round caps, no fill, opacity .8): `M19 15 Q23 21 21 29`, `M31 12 Q35 20 33 30`, `M43 14 Q47 21 45 29`. Face: ex1=27, ex2=37, ey=20.
2. **tuna-maki**: body `<rect x=14 y=13 width=36 height=27 rx=6 fill="#1B2620"/>`; rice top `<ellipse cx=32 cy=14 rx=18 ry=6 fill="#FFFDF7"/>`; filling `<ellipse cx=32 cy=14 rx=7 ry=2.8 fill="#D8344A"/>`. Face: ex1=27, ex2=37, ey=27, fc=`#FFFDF7` (no shine; blush still pink).
3. **tamago**: rice block; omelette `<rect x=9 y=12 width=46 height=16 rx=4 fill="#F6C744"/>`; top band `<rect x=9 y=12 width=46 height=4 rx=2 fill="#FADB7A"/>`; nori belt `<rect x=38 y=11 width=7 height=28 rx=1 fill="#1B2620"/>`. Face: ex1=19, ex2=29, ey=19.
4. **ebi-nigiri**: rice block; body `<path d="M8 24 Q12 12 30 13 Q48 14 53 22 Q44 31 30 30 Q12 30 8 24 Z" fill="#FF9E6B"/>`; tail `<path d="M52 22 L60 15 L59 31 Z" fill="#E8573A"/>`; stripes (stroke `#FFD3BD`, width 2, round): `M18 15 L18 29`, `M41 15 L41 28` (keep the middle clear for the face). Face: ex1=25, ex2=35, ey=20.
5. **kappa-maki**: identical to tuna-maki with filling `fill="#6DBE45"` and an inner dot `<circle cx=32 cy=14 r=1.2 fill="#FFFDF7"/>`.
6. **ikura-gunkan**: wrap `<rect x=12 y=16 width=40 height=24 rx=8 fill="#1B2620"/>`; rice top `<ellipse cx=32 cy=17 rx=20 ry=6 fill="#FFFDF7"/>`; roe: 7 circles r=3.2 `fill="#FF5A36"` at (26,13) (32,12) (38,13) (23,17) (29,16) (35,16) (41,17), each with highlight `r=1 fill="#FFFFFF" opacity=.8` at (cx−1, cy−1). Face: ex1=27, ex2=37, ey=29, fc=`#FFFDF7`.
7. **unagi-nigiri**: rice block; eel `<path d="M8 25 Q10 12 32 12 Q54 12 56 25 Q54 30 32 30 Q10 30 8 25 Z" fill="#8B4A2B"/>`; glaze lines (stroke `#C27A4A`, width 2.5, round, opacity .9): `M14 18 L22 14`, `M24 26 L36 16`, `M44 24 L52 18`; nori band `<rect x=40 y=11 width=6 height=28 rx=1 fill="#1B2620"/>`. Face: ex1=20, ex2=30, ey=21, fc=`#FFFDF7`.
8. **inari**: pouch `<path d="M10 37 Q7 18 20 14 Q32 10 44 14 Q57 18 54 37 Q32 42 10 37 Z" fill="#D9A05B" stroke="#B57E3E" stroke-width=1.2/>`; opening `<ellipse cx=32 cy=16 rx=16 ry=4 fill="#FFFDF7"/>`; sesame: 4 ellipses rx=1 ry=0.6 fill `#1F2A24` at (26,15) (31,17) (36,15) (40,17). Face: ex1=27, ex2=37, ey=27.

Accessibility: `<svg role="img" aria-label="{Display name}">` unless decorative (`aria-hidden="true"` when a text label is next to it).

Bot naming: bots get the name of a sushi kind's display name in a cute form. List (`BOT_NAMES` in shared): "Kappa Chan", "Maki Bot", "Nori-san", "Tamago Taro", "Wasabi Whiz", "Ebi Express", "Ikura Ichi", "Unagi Uno", "Inari Ina", "Ginger Gus". Bot sushi = random kind.

## 8. Responsive behaviour
Breakpoints (Tailwind defaults): `sm 640`, `md 768`, `lg 1024`.
- ≥ 1024: layouts as wireframed. Results: summary and table side by side (5/7 columns).
- 768–1023: results stack (summary above table). Hero belt shown below hero text.
- < 768: header hamburger; hero belt hidden; track label column shrinks to 96 px (name only, badges become a 6 px dot: bot = grey, you = primary); WPM column hidden during race (shown in results).
- < 640: passage 18/30; card padding 16; stat tiles 2 per row.

**Spectator mode (mobile)**: `isSpectatorDevice = matchMedia("(pointer: coarse)").matches && !matchMedia("(pointer: fine)").matches` evaluated at load; overridden to `false` for the session the first time a `keydown` event with `event.key.length === 1` arrives from a physical keyboard. In spectator mode:
- Banner (warning-bg, top of race/practice/room pages): "Typing needs a physical keyboard. You can watch races from here."
- Practice page: shows banner + passage + a `[Back home]` button; no countdown.
- `/race`: instead of matchmaking, emits `race:spectate` (newest RACING or COUNTDOWN public race); shows track + passage without input; "No races running right now. [Check again]" if none.
- `/r/:code`: joins as spectator (`room:join` with `spectator: true`): sees lobby, countdown, race and results; listed under the track as "Watching: 2" count; never takes a lane.

## 9. Accessibility
- Contrast: all text pairs in §2.1 meet WCAG AA (≥ 4.5:1 normal text, ≥ 3:1 large text/UI). Do not put `--color-primary` text on light backgrounds; use `--color-link`.
- Colour is never the only signal: errors also show red background + shake + input border; place uses number; bots have a "BOT" text badge; own lane has "YOU".
- Focus: visible ring per §2.3; on route change focus moves to the page `h1` (`tabindex=-1`). On GO, focus moves to the typing input. On FINISHED, focus moves to the primary results button.
- Live regions: countdown (`assertive`); own place on finish (`polite`, e.g. "You finished 2nd with 61 words per minute"); others' progress is **not** announced (too noisy); a visually hidden summary table of racers' progress is available via a "Race status" `<details>` element below the track (`<summary>Race status</summary>` with a list "sakura_kid: 45%").
- Reduced motion: `@media (prefers-reduced-motion: reduce)` disables belt slats, bob, hops, confetti, countdown scaling, caret transition, shake, skeleton pulse; sushi translate transitions shortened to 0 ms. A user toggle in the header menu "Reduce motion" (stored in `localStorage["sr.reduceMotion"] = "1"`) adds class `reduce-motion` on `<html>` with the same effect.
- Keyboard: everything reachable by Tab; Esc closes dialogs/menus; tab order follows visual order; skip link "Skip to content" as first focusable element.
- Screen-reader labels: input `aria-label="Type the passage here"`; passage `<p aria-label="Passage to type">` plus `aria-describedby` linking to a hidden text "Next word: {word}" updated per commit.
- Text resize to 200 % must not break layout (use rem for font sizes).

## 10. Decisions
| # | Decision | Rationale |
|---|---|---|
| D1 | Parallel lanes (one belt per racer) rather than one circular belt | Readable progress comparison; still reads as kaiten-zushi belts with the counter at the end |
| D2 | Monospace passage font | Predictable caret measurement and wrapping; good typing legibility |
| D3 | Fonts self-hosted via @fontsource | Offline requirement |
| D4 | Visible input box (TypeRacer style) | Clear error state, better for screen readers and IMEs than a hidden input |
| D5 | Hand-made SVG chart, no chart library | Small, offline, enough for one line chart |
| D6 | Emoji in wireframes are placeholders only; the UI uses the SVG sushi of §7, never emoji | Consistent original art |
