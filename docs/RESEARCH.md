# Sushi Racer – Research

Status: final (research session 2026-11-28). Audience: product owner + developer model. This doc is background only; binding decisions live in PRD.md, DESIGN.md, ARCHITECTURE.md.

## Contents
1. TypeRacer (reference game)
2. Similar games: Monkeytype, Nitro Type, Keybr
3. Technical best practices
4. Public-domain passage sources
5. Decisions derived from research
6. Sources

---

## 1. TypeRacer (reference game)

Method note: `play.typeracer.com` is a client-rendered JavaScript app; a plain fetch returned only the page title ("TypeRacer - Play Typing Games and Race Friends"), and `data.typeracer.com/pit/about` returned 404. Findings below come from TypeRacer's official blog, Wikipedia, third-party help articles, and widely documented public gameplay. Items marked *(gameplay)* are well-known behaviour of the live game that is not written down on a page we could fetch; treat them as reference, not as a spec.

### 1.1 Race flow
1. **Enter a race** – from the home page the player clicks "Enter a typing race" and is placed into a public race with other players of any skill level. *(gameplay)*
2. **Waiting** – the race track shows each racer as a car in its own lane; the page says it is waiting for more players. *(gameplay)*
3. **Countdown** – a traffic-light style countdown runs; more players can join during it. *(gameplay)*
4. **Typing** – the passage (a quote from a book, film or song) is shown above an input box. Cars move right in proportion to how much of the text each racer has typed correctly. *(gameplay)*
5. **Results** – each racer gets a place (1st, 2nd, …), WPM, time and accuracy; the player can "Race again". Wikipedia lists five post-race metrics: registered WPM, unlagged WPM, accuracy, points and rank. [W]
6. Race length: TypeRacer sizes quotes so a race lasts about 30+ seconds and "generally no shorter than 26-27 seconds"; quote length is scaled to skill level (example: 209-character text, 200-character minimum). [B2018]

### 1.2 Typing input and errors
- Text must be typed with 100 % correctness to progress; a mistake has to be fixed before the car moves again. [W] *(gameplay)*
- Input box turns red on an error; the erroneous part of the text is highlighted red; the current word is highlighted/underlined. *(gameplay)*
- Words are entered in an input box one at a time; completing a word plus the following space clears the box. *(gameplay)*
- "Instant Death Mode" variant: one mistake ends the race. [B2018 nav]

### 1.3 WPM and accuracy
- WPM counts a "word" as 5 characters (changed in 2008 from counting real words). [B2008]
- The official score is computed server-side and includes network latency ("lag"); the "replay"/unlagged score is computed from the client's own keystroke timings and is "only ever the same or faster". Latency can cost very fast typists ~27 WPM on short texts. [B2018]
- Accuracy is based on the ratio of incorrect/extra letters to correct ones. [W]
- Points = words typed × (WPM / 60). [W]
- Displayed average is commonly the average of the last 10 races. [secondary source]

### 1.4 Multiplayer matchmaking
- Public races mix whoever is online; there are "universes" (separate race pools such as Numbers, Long Texts, Dictionary mode). [W][B2018]

### 1.5 Practice mode
- A "Practice Racetrack" exists; ghost races ("Do over?") run there and results don't count toward the average. [B2011]
- Later, texts can be chosen by theme for practice and custom tracks. [B2023]

### 1.6 Private races ("Race your Friends")
- Button on the home page creates a racetrack and gives a shareable link; friends open the link to join. [Zendesk][EdTech]
- Since 2021: up to 200 players per private track, creator chat commands starting with `//` to change settings or add/remove bots. [B2021]

### 1.7 Profiles, stats, leaderboards
- Profiles show races completed, average WPM, best WPM, and score history; leaderboards/stat sites (typeracerdata.com, typingstats.com) exist. [W][B2018]

### 1.8 Anti-cheat
- **Typing test / CAPTCHA**: when a player exceeds 110 WPM (previously 100), they must pass a CAPTCHA typing test that requires typing within 25 % of the race WPM (e.g. a 145 WPM race requires 108 WPM on the test). Passing certifies the higher of test and race score; the player is not asked again unless a race exceeds the certified score + 25 %. Not every word must be correct. [B2008]
- Server-side scoring (latency-inclusive) "isn't susceptible to hacking or alteration by cheaters". [B2018]
- Known weakness: browser bots that wait for the user's first real keystroke (so `isTrusted` checks pass) and then inject the rest. [MS2026]

## 2. Similar games

### 2.1 Monkeytype (solo typing test)
- WPM = characters in correctly typed words (including spaces) / 5, normalised to 60 s; raw WPM includes incorrect words; accuracy = % of correctly pressed keys. Live WPM line is a global average, raw line is momentary. [MT]
- **Borrow**: minimal, distraction-free text area; smooth caret; per-second WPM chart on results; theme switching; "restart" hotkey (Tab/Esc).

### 2.2 Nitro Type (multiplayer, school-friendly)
- Car moves only when text is typed correctly; one "nitro" per race (Enter skips the current word); friend races up to 4 invitees; garage of collectible cars on the profile. [CH][NW]
- **Borrow**: collectible/cosmetic racer identity (→ choose your sushi piece), strong kid-friendly visuals, clear positions on a track. **Do not borrow**: nitro (breaks WPM fairness), currencies/paid tiers (out of scope).

### 2.3 Keybr (adaptive trainer)
- Tracks per-key statistics and generates lessons around the weakest keys; unlocks letters when speed + accuracy targets are met. [KB][ED]
- **Borrow (later feature)**: per-key error stats on the profile ("your weakest keys: q, z, ;").

## 3. Technical best practices

### 3.1 Real-time progress sync
- Use one Socket.IO room per race; server is authoritative and broadcasts a compact snapshot at a fixed tick (10 Hz is plenty for a progress bar). Clients send their own progress throttled (≤10/s). Server timestamps (`serverNow`) let the client compute a clock offset for an accurate countdown.
- Socket.IO "connection state recovery" (v4.6+) restores `socket.id`, rooms and `socket.data` and replays missed packets for `maxDisconnectionDuration` (docs example: 2 minutes); recovery is not guaranteed, so the app must still resync state itself; `socket.recovered` tells whether it worked. [SIO]

### 3.2 Server-side WPM validation
- Compute the official result on the server from server receive times, and cross-check client-reported keystroke timings (TypeRacer's "registered vs replay" split). [B2018]
- Reject physically impossible inputs: speed caps, burst caps, and keystroke-log replay that must reproduce the passage exactly.

### 3.3 Preventing paste and bot input
- Block `paste`, `drop`, `insertFromPaste`/`insertFromDrop` input types; reject any single input event inserting >1 character; ignore events with `isTrusted === false`. These are client hints only. [MS2026][TS]
- Server-side cadence checks: perfectly regular intervals indicate automation, but simple variance checks are defeated by random jitter, so combine signals (speed caps, interval statistics, replay validation, high-WPM verification test). [FC][TS]

### 3.4 Disconnects and reconnects
- Keep a disconnected racer's slot for a grace period; on reconnect, send a full race snapshot (`race:state`) and let the client resume from the server's committed character index. Mark DNF if not back before the race ends.

## 4. Public-domain passage sources
- **Project Gutenberg**: terms are set by the license inside each eBook; public-domain works need no permission, but the "Project Gutenberg" trademark must be removed from modified/commercial redistributions. A few Gutenberg books are still copyrighted — check each one. [PG]
- **US public domain cut-off**: as of 1 January 2025, works published in the US in 1929 or earlier are public domain (95-year term); on 1 January 2026, 1930 works joined. We use **≤ 1929** only to be safe. [UO][PG]
- **Translations** carry their own copyright: only use translations themselves published ≤ 1929 (e.g. Constance Garnett's Tolstoy, 1901; Lionel Giles' Sun Tzu, 1910).
- US government documents (Declaration of Independence, Gettysburg Address) are public domain.
- Our passages are short excerpts (100–450 chars) normalised to ASCII. Attribution (title, author, year) is shown for courtesy; we never mention "Project Gutenberg" in the app.
- No TypeRacer passages and no copyrighted quotes (song lyrics, films, modern books) are used. The curated starter set is in `docs/passages.json`.

## 5. Decisions derived from research
> **Update 2026-11-28:** the owner dropped anti-cheat entirely. R4 and the anti-cheat findings in §1.8 and §3.2–3.3 are background only and are **not** implemented. Race durations are server-measured, so the "registered vs lag" idea from R2 is kept, but there's no validation.

| # | Decision | Why |
|---|----------|-----|
| R1 | Must-correct-to-advance input model with a visible input box and red error state | Core TypeRacer feel; keeps WPM = correct chars only |
| R2 | WPM = chars/5 per minute; official time from server with lag allowance | Industry standard; server-authoritative like TypeRacer |
| R3 | Accuracy = correct keystrokes / total character keystrokes | Monkeytype-style, easy to explain |
| R4 | High-WPM verification ("Chef's Test", offline, no third-party CAPTCHA) at >120 WPM, 25 % rule | Adapted from TypeRacer; must work offline |
| R5 | Bots fill lonely lobbies, clearly labelled as bots | TypeRacer private tracks support bots; avoids empty races |
| R6 | Passages ≤1929 only, ASCII-normalised, 100–450 chars | Legal safety; 30–90 s races at 40–80 WPM |
| R7 | Socket.IO with connection-state recovery (30 s) + explicit resync | Official feature + guaranteed correctness |
| R8 | Cosmetic racer choice (sushi piece) instead of currencies | Nitro Type engagement without economy scope |

## 6. Sources
- [W] Wikipedia, "TypeRacer": https://en.wikipedia.org/wiki/TypeRacer
- [B2008] TypeRacer blog, "new speedometer and improved cheat protection" (2008-05-19): https://blog.typeracer.com/2008/05/19/new-speedometer-and-improved-cheat-protection
- [B2011] TypeRacer blog, "Ghost Racing and Practice Racetracks": https://blog.typeracer.com/2011/12/16/ghost-racing-and-practice-racetracks
- [B2018] TypeRacer blog, "Lag on TypeRacer…": https://blog.typeracer.com/2018/01/29/lag-on-typeracer-and-the-secret-to-unlocking-the-fastest-typeracer-scores/
- [B2021] TypeRacer blog, "TypeRacer update 2021 … private tracks": https://blog.typeracer.com/2021/09/24/typeracer-update-2021-whats-been-happening-dark-mode-universes-private-tracks-enhancements-more-to-come
- [B2023] TypeRacer blog, "new feature alert: customize and play the texts you want": https://blog.typeracer.com/2023/12/20/new-feature-alert-customize-and-play-the-texts-you-want-to-type-brand-new-avatars-to-the-moon-and-featured-on-addicting-games-also-happy-holidays
- [Zendesk] "Using TypeRacer for Events/Tournaments": https://teachmehelp.zendesk.com/hc/en-us/articles/5920830212503-Using-TypeRacer-for-Events-Tournaments
- [EdTech] Educators Technology, "TypeRacer – learn typing through racing": https://www.educatorstechnology.com/2022/12/typeracer-learn-typing-through-racing.html
- [MS2026] "Hacking TypeRacer" (bot technique write-up): https://mathewsachin.github.io/blog/2026/03/20/hacking-typeracer.html
- [MT] Monkeytype About page: https://monkeytype.com/about
- [CH] Computer Hope, "Nitro Type": https://www.computerhope.com/jargon/n/nitro-type.htm
- [NW] Nitro Wiki, Races / Garage: https://nitro.fandom.com/wiki/Races , https://nitro.fandom.com/wiki/Garage
- [KB] keybr.com README: https://github.com/aradzie/keybr.com (mirror: https://cdn.jsdelivr.net/gh/aradzie/keybr.com@master/README.md)
- [ED] Educators Technology, Keybr review: https://www.educatorstechnology.com/2022/11/keybr-review-tests-to-improve-typing.html
- [SIO] Socket.IO docs, Connection state recovery: https://socket.io/docs/v4/connection-state-recovery/ ; Server options: https://socket.io/docs/v4/server-options/
- [FC] FCaptcha v1.3 keystroke cadence write-up: https://website-ds1.pages.dev/blog/fcaptcha-v1-3-keystroke-cadence-biometrics-playwright-detection
- [TS] Transmit Security, bot detection via input-method analysis: https://transmitsecurity.com/blog/bot-detection-based-on-input-method-analysis
- [PG] Project Gutenberg permissions: https://gutenberg.org/policy/permission.html ; copyright help: https://gutenberg.org/help/copyright
- [UO] University of Oregon public-domain FAQ: https://research.uoregon.edu/manage/innovation-impact/public-domain-faq
