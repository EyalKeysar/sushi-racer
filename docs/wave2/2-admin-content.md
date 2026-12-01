# Phase 2 – Admin and content (F07–F14)

## Before you start

- Every admin or studio change is a POST. Cookies are `SameSite=Lax` and bodies must be JSON,
  which is the project's cross-site protection. Do not add another scheme.
- A passage is **playable** when `active && !disabled`. `active` belongs to the seed files;
  `disabled` belongs to admins and the seed never writes it.

## [x] F07 – Roles, settings and passage fields

**Goal:** Admin accounts and the data later tasks need.

**Files:** schema + migration `roles`; new `server/src/auth/requireAdmin.ts`,
`settings/settings.ts`, `scripts/promoteAdmin.ts`; `server/package.json`;
`http/routes/{me,auth}.ts`, new `http/routes/settings.ts`; `passages/passageService.ts`;
`shared/src/types.ts`; `web/src/context/IdentityContext.tsx`; `README.md`.

**Database**

```prisma
// User:    role        String  @default("player")   // 'player' | 'admin'
// Passage: disabled    Boolean @default(false)
//          source      String  @default("builtin")  // 'builtin' | 'studio'
//          kind        String  @default("prose")    // 'prose' | 'code'
//          language    String?
//          difficulty  Int     @default(0)          // 1..5, 0 = not rated
//          createdById String?
model Setting {
  key   String @id
  value String
}
model AuditLog {
  id        String   @id @default(cuid())
  adminId   String
  action    String
  target    String   @default("")
  createdAt DateTime @default(now())

  @@index([createdAt])
}
```

**Behaviour**

- `npm run admin:promote -w @sushi/server -- <username>` (script modelled on
  `resetPassword.ts`) sets `role = 'admin'`; prints `<name> is now an admin`. This is the only way
  to create an admin. Add it to README "Admin tasks".
- `requireAdmin(deps)` middleware: anyone who is not an admin gets `notFound()`.
- `ServerSettings = { registrationOpen: boolean; emotesEnabled: boolean; studioAccess: 'admins' |
  'accounts' }`, defaults `true, true, 'admins'`. `createSettings(prisma)` returns `get()` and
  `update(partial)`, cached in memory. Add `settings` to `Deps` and to `makeDeps`.
- `GET /api/settings` → the settings object.
- Signup when closed → 403 `FORBIDDEN`, "Sign-ups are closed on this server."
- `GET /api/me` returns `{ identity, isAdmin }`. `IdentityContext` exposes `isAdmin`; after login,
  signup and logout it calls `refresh()` to update it.
- `PassageService.prose()` returns the playable prose passages. The random pool, the Daily
  Special and `/api/text/chunk` all use it.

**Tests:** promote script; 404 for guest and player; settings persist; closed sign-up; a disabled
passage is never picked and stays disabled after `seedPassages` runs again.

**Verify:** Standard checks; build check.
**Depends on:** F06

## [x] F08 – Admin API

**Goal:** Everything the control room needs, on the server.

**Files:** new `server/src/admin/{audit,backup,liveRaces}.ts`, `http/routes/admin.ts` (split into
`routes/admin/*.ts` if long); `race/RaceManager.ts`; `realtime/io.ts`; `app.ts`;
`scripts/backup.ts`; `shared/src/{types,events}.ts`.

**Wiring:** admin routes take the `live` argument of `createApp` (P08). Without it, routes that
need the live server answer 404.

**New:** error code `KICKED`; event `'server:notice': (n: ServerNotice | null) => void` in
`ServerToClientEvents`, `ServerNotice = { message: string; expiresAt: number }`. Send the current
notice to each new socket.

**Routes** (all under `/api/admin`, all behind `requireAdmin`, every POST writes an audit row)

| Route | Body → result |
| ----- | ------------- |
| `GET live` | `{ races: LiveRace[], notice }`. `LiveRace = { channelId, mode, roomCode, status, rules, spectators, racers: [{ racerId, displayName, isBot, status, connected, progressPct }] }` |
| `POST races/:channelId/end` | RACING: `race.finish()`. Otherwise send every socket `race:error` `ROOM_CLOSED` "An admin closed this race." and delete it |
| `POST races/:channelId/kick` | `{ racerId }`. Send that socket `race:error` `KICKED` "An admin removed you from this race.", then `race.leave`, and clear both indexes |
| `POST notice` | `{ message: 1..200 chars, minutes: 1..120 }` → broadcast to all |
| `POST notice/clear` | broadcast `null` |
| `GET users?q=&page=` | 25 per page: `{ users: [{ id, username, role, createdAt, races }], total }` |
| `POST users/:id/password` | `{ password }` (normal rules); deletes sessions and disconnects sockets |
| `POST users/:id/signout` | deletes sessions, disconnects sockets |
| `POST users/:id/rename` | `{ username }` (signup rules; 409 `USERNAME_TAKEN`) |
| `POST users/:id/delete` | `{ confirmUsername }` must match. Results keep their name but lose `userId`. Admins cannot delete themselves (409 `BAD_STATE`) |
| `GET passages?q=&kind=&page=` | 25 per page with `disabled`, `active`, `source`, `difficulty` |
| `POST passages/:id/disabled` | `{ disabled }`; refuse to disable the last playable prose passage: 409 `BAD_STATE` "At least one passage must stay on."; reload `PassageService` |
| `GET settings`, `POST settings` | read / partial update |
| `GET server` | `{ version, uptimeSec, dbBytes, audit: [100 newest] }` |
| `POST backup` | `{ file }` using `admin/backup.ts` |

- Move the `VACUUM INTO` logic into `admin/backup.ts`; the script calls it.
- Disconnecting a user's sockets: loop `io.sockets.sockets`, match `socket.data.identity.id`,
  call `socket.disconnect(true)`.

**Tests:** every route refuses a player; kick and end with two connected test clients; delete
keeps results; last-passage protection; backup creates a file (use a temp folder in the test).

**Verify:** Standard checks.
**Depends on:** F07

## [x] F09 – Passage studio API

**Goal:** Turn the host's own text into passages.

**Files:** new `shared/src/{passageRules,textImport}.ts`; `server/src/scripts/seedPassages.ts`;
new `http/routes/studio.ts`; `app.ts`, `http/errors.ts`; `passages/passageService.ts`,
`http/routes/passages.ts`.

**Shared**

- Move `validatePassage` to `passageRules.ts` (same rules and messages; the seed script imports it).
- `textImport.ts`:
  - `stripGutenberg(raw)`: if a line contains `*** START OF`, drop everything up to and including
    it; if a line contains `*** END OF`, drop it and everything after.
  - `normalizeText(raw)`: curly quotes → straight; `–`/`—` → `-`; `…` → `...`; remove other
    characters outside printable ASCII (after NFKD, which strips accents); collapse all
    whitespace to single spaces; trim.
  - `splitPassages(text)`: split into sentences after `.`, `!`, `?` (including a closing quote)
    followed by a space; pack whole sentences greedily into passages of 150–400 characters;
    drop sentences over 400 and a final remainder under 150. Returns `{ passages, dropped }`.
  - `difficulty(text)`: with `w` = average letters per word, `p` = punctuation share, `u` =
    capital share, `d` = digit share, `r` = share of `jqxzkv`:
    `clamp(1 + floor((w - 3.5) * 1.2 + p * 20 + u * 15 + d * 40 + r * 15), 1, 5)`.

**Server**

- In `app.ts`, **before** the global parser add
  `api.use('/studio', express.json({ limit: '6mb' }));` (the later parser then skips the body).
  In `errorHandler`, map `err.type === 'entity.too.large'` to 413 `VALIDATION` "That is too large."
- `requireStudio`: admins always; accounts when `studioAccess === 'accounts'`; else `notFound()`.

| Route (`/api/studio`) | Body → result |
| --------------------- | ------------- |
| `POST preview` | `{ text: 1..5_000_000 }` → `{ passages: [{ text, difficulty }] (first 2000), dropped }` |
| `POST publish` | `{ title: 1..100, author: 1..100, year: -3000..2100, passages: [{ text }] (1..2000) }` → validate each (400 with the first problem), create with `id = 's-' + randomUUID()`, `source 'studio'`, `createdById`, difficulty; reload; `{ created }` |
| `GET mine` | your studio passages (admins see all studio passages) |
| `POST passages/:id/delete` | own passage or admin. If any race or daily special uses it, set `disabled` instead and return `{ removed: false }`; else delete, `{ removed: true }` |

- `PassageService.reload()` = `loadAll()`.
- Seeding sets `difficulty` on built-in passages.
- `GET /api/passages/random` accepts `difficulty=1..5`; if none match, use any difficulty.
- Practice page: select "Difficulty": `Any`, `1`–`5` (query `?difficulty=`).

**Tests:** Gutenberg stripping, CRLF and curly quotes, packing limits, an easy text rates below a
hard one, access rules, 6 MB limit only on studio routes, published passage is playable at once.

**Verify:** Standard checks.
**Depends on:** F07

## [x] F10 – Admin control room screens

**Goal:** Run a LAN event from the browser.

**Files:** new `web/src/routes/AdminPage.tsx`,
`components/admin/{LiveTab,NoticeTab,PlayersTab,PassagesTab,SettingsTab,ServerTab}.tsx`,
new `components/layout/NoticeBanner.tsx`, `AppShell.tsx`, `AccountMenu.tsx`, `router.tsx`.

- Route `/admin`; render `NotFoundPage` when `!isAdmin`. `AccountMenu` shows "Admin" for admins.
- Tabs (use `components/ui/Tabs`): **Live** (poll `GET live` every 1000 ms while visible; per race:
  mode, code, status, rules, racers with progress; buttons "Watch" for rooms (link
  `/r/<CODE>?watch=1`), "Kick", "End race"), **Broadcast** (message, minutes, "Send", "Clear"), **Players** (search,
  paging; "Reset password", "Sign out", "Rename", "Delete"), **Passages** (filter, paging, on/off
  switch), **Settings**, **Server** (stats, "Back up now", audit table).
- End, kick, delete and sign-out use `Dialog` confirmation; delete requires typing the username.
- Show server error messages with a toast.
- `NoticeBanner`: listens for `server:notice`, shows a `role="status"` bar under the header until
  `expiresAt` or dismissal.
- `RoomPage` treats `?watch=1` like a spectator device (it joins with `spectator: true`), so
  watching never takes a seat. Add `RoomPage.tsx` to the files you change.

**Tests:** non-admin sees not found; kick asks to confirm then posts; delete stays disabled until
the name matches; banner appears and expires.

**Verify:** Standard checks; build check; manual: kick a second browser from a room.
**Depends on:** F08

## [x] F11 – Passage studio screens

**Goal:** Import, review and publish text.

**Files:** new `web/src/routes/StudioPage.tsx`,
`components/studio/{ImportForm,ReviewList,MyPassages}.tsx`, `router.tsx`, `AccountMenu.tsx`.

- Route `/studio`; not found without access (admin, or account when settings allow).
- Step 1: textarea or "Choose a .txt file" (read with `File.text()`, 5 MB limit message).
  Always show: "Only import text you have the right to use."
- Step 2: list of proposed passages, 20 per page, each with editable text, character count,
  difficulty, "Merge with next", "Remove"; validation message under an invalid one.
- Step 3: title, author, year, "Publish {n} passages". Success toast `Published {n} passages`.
- "Your passages": list with delete.
- Do not render thousands of editors at once.

**Tests:** preview → edit → publish sends the edited text; merge; invalid blocks publishing.

**Verify:** Standard checks; build check; import a long text file and race one of its passages.
**Depends on:** F09, F10

## [x] F12 – Code Kitchen: engine and server

**Goal:** Lines and indentation work; code passages exist.

**Files:** `shared/src/{engine,types,constants,passageRules,rules,events}.ts`, new
`shared/src/code.ts`; new `server/prisma/snippets.json`; `scripts/seedPassages.ts`;
`passages/passageService.ts`; `race/{Race,Bot,rooms,persist}.ts`; `realtime/schemas.ts`;
`http/routes/{passages,practice,leaderboard}.ts`, `stats/leaderboard.ts`; schema + migration
`code`.

**Contracts**

- `export type CodeLanguage = 'python' | 'javascript' | 'c';`
- `RaceRules.language: CodeLanguage | null` (default `null`). `encodeRules` adds `CODE:python`.
- `PassageDTO.kind: TextKind` and `PassageDTO.language: CodeLanguage | null`.
- `RaceResult` columns `textKind String @default("prose")`, `language String?`.
- `isRanked` already returns false for code.

**Engine**

- `segmentEnd` ends a segment after the first space **or newline**; `segmentBoundaries` (used by
  `Bot.ts`) must agree with it.
- `createEngine(text, committed, { autoIndent })` stores `autoIndent` in the state. When a commit
  ends with `\n` and `autoIndent` is set, also advance `committed` over the following spaces.
  Prose behaviour must not change.
- `code.ts`: `typedLength(text, progress)` = `progress` minus indentation characters (spaces that
  directly follow a newline, or start the text) before it; `stripIndent(text)`;
  `rawIndex(text, strippedIndex)` maps a position in the stripped text back.
  For code, all WPM uses typed length, on client and server. Bots type the stripped text and their
  position is mapped back with `rawIndex`.

**Code passage rules** (`validateSnippet`): printable ASCII and `\n`; no tabs; no trailing spaces
on a line; no empty first or last line; 40–600 characters; at most 20 lines.

**Snippets:** write at least 15 per language yourself (small functions and loops; no copied code),
shape `{ id: 'code-py-01', title, language, text }`, author `Sushi Racer`, year 2026. Seed them as
`kind 'code'`.

**Server**

- `PassageService.random(exclude, rand, filter?)`, `filter = { kind?, language?, difficulty? }`;
  `kind` defaults to `'prose'`, so every existing caller stays prose-only.
- When the host's `room:setRules` changes `language`, the room picks a matching passage and a new
  `roundId` (clients then reset). Rematch picks the same kind and language.
- `GET /api/passages/random?kind=code&language=python`.
- Race and practice saving store `textKind` and `language` from the passage and compute `ranked`
  from them. The Daily Special and `/api/text/chunk` keep using `PassageService.prose()`.
- `GET /api/leaderboard?language=python` ranks finished code results in that language by the same
  boards and periods (`ranked` is ignored here).

**Tests:** newline and indent commits; backspace never crosses a commit; typed length; bot reaches
the end of code; snippet validation covers the whole seed file; prose tests unchanged.

**Verify:** Standard checks.
**Depends on:** F09

## [x] F13 – Code Kitchen: screens

**Goal:** Race on code.

**Files:** new `web/src/components/race/CodeText.tsx`; `TypingPanel.tsx`, `TypingInput.tsx`,
`TypingReport.tsx`, `HostControls.tsx`, `routes/{PracticePage,LeaderboardPage,PlayPage}.tsx`,
`lib/typingAnalysis.ts`.

- `TypingPanel` renders `CodeText` when the passage is code.
- `CodeText`: monospace, `white-space: pre`, line numbers (not read aloud), current line
  highlighted, auto-scroll to keep it visible, same colouring and caret behaviour as
  `PassageText`. Show `⏎` at line ends still to be typed. Fog hides words the same way.
- `TypingInput` prop `multiline`: Enter (keydown, and `insertLineBreak`) sends `\n`; do not strip
  newlines from pasted text; display `\n` in the box as `⏎`. Tab keeps moving focus.
- Heatmap: preserve line breaks (`whitespace-pre-wrap`). Check `keyFor` maps every shifted symbol
  (`{ } < > | _ + ~` and so on) to its key; add any that are missing, with a test over all
  printable ASCII.
- Rooms: select "Code Kitchen": `Off`, `Python`, `JavaScript`, `C`.
- Practice tab "Code Kitchen" (`?mode=code&language=`). Leaderboard gets a language select
  (`Prose`, `Python`, `JavaScript`, `C`). Play card "Code Kitchen".

**Tests:** Enter commits a line; indentation appears pre-typed; practice saves; board switches.

**Verify:** Standard checks; build check; type one snippet in each language.
**Depends on:** F12, F03

## [x] F14 – Offline zip script

**Goal:** `npm run package:offline` builds the self-contained Windows zip.

**Files:** new `scripts/package-offline/{package.mjs,launch.mjs,README-OFFLINE.txt,verify.mjs}`;
root `package.json`; `eslint.config.js` only if needed; `README.md`.

A working version, which passed its checks on commit `60e569c`, is in [reference/](reference/)
with `.txt` added to each name. Copy those four files, remove the final `.txt`, then:

- `package.mjs`: take the repository root from its own location instead of an argument; stage in
  `release/stage/`; keep output `release/sushi-racer-offline-win-x64.zip`.
- Include `snippets.json`, bundle `promoteAdmin.ts` too, and add `admin-promote.bat` plus an
  `admin-promote` command in `launch.mjs` that asks for the username when none is given.
- The runtime dependency list is derived from `apps/server/package.json`; keep it that way.
- Root script: `"package:offline": "npm run build && node scripts/package-offline/package.mjs"`.
- `verify.mjs`: extend with admin promotion and one admin request.

**Verify:** Standard checks. Stop the dev server, run `npm run package:offline`, extract the zip to
an empty folder and run `verify.mjs <folder> <repo>`: all checks pass.
**Depends on:** F13
