# Sushi Racer – Security patches

4 tasks from a code review of the server and web app. Written 2026-12-11 against commit `bf04800`.

## 1. What the review found

The server is in good shape: session and guest tokens are random and stored only as hashes,
passwords use scrypt with constant-time compare, admin routes re-read the role and need a fresh
password, every body and socket payload goes through zod, raw SQL is parameterized, CSRF is covered
by SameSite=Lax + JSON + Origin checks, theme colours are strict hex, and there is no
`dangerouslySetInnerHTML`. Secrets, databases and backups are git-ignored.

What is left:

| ID  | Severity | Problem                                                                                |
| --- | -------- | -------------------------------------------------------------------------------------- |
| S01 | Medium   | Password change, "sign out other devices" and logout leave live sockets signed in      |
| S02 | Low      | No Host-header check, so DNS rebinding can reach the server through a player's browser |
| S03 | Low      | Some socket events have no rate limit (room/raid join, emotes, progress)               |
| S04 | Low      | Many sign-ins at once can run many 32 MiB scrypt hashes at the same time              |

Out of scope, by design: cheating or faked results (CLAUDE.md "No anti-cheat", ARCH §9), plain
HTTP on the LAN, HSTS (ARCH §8.3). Do not add them.

## 2. Workflow and rules (every task)

- Take the **first** task in §3 whose heading starts with `## [ ]`. Do only that task.
- Otherwise follow the workflow in `CLAUDE.md` (read, implement with tests, check, tick the heading
  here, commit `<TaskID>: <title>`, do not push unless asked) and the rules in
  `docs/FEATURE_PLAN.md` §3: offline, no new dependency, files under about 300 lines, tests next to
  the code. Notes go in a `## Security patches` section at the end of `docs/wave2/NOTES.md`.
- Log refusals with `securityEvent` (`http/securityLog.ts`), never `console.log`.
- Throttles here must never refuse normal play: a fast typist (250 WPM) and a full room of 10 must
  pass untouched. They limit floods, they do not judge results.
- Standard checks: `npm run check`. S02 also runs `npm run e2e:edge`.

## 3. Tasks

## [x] S01 – Close a signed-out session's sockets

**Goal:** When a session ends, its open sockets end too, as the admin reset already does.

**Files:** `apps/server/src/realtime/io.ts`, `realtime/handlers.ts` (`SocketData`), new
`realtime/disconnectSessions.ts` (+ test), `app.ts`, `http/routes/password.ts`,
`http/routes/auth.ts`, `http/routes/admin/users.ts`, `auth/identity.ts`.

- In the `io.use` middleware, also store `socket.data.sessionHash`: `hashToken` of the session
  cookie when the identity is a user, otherwise `null`. `resolveIdentity` may return it, or the
  middleware hashes the cookie itself.
- New `disconnectSessions(io, userId, { keep?: string; only?: string })`: disconnects
  (`socket.disconnect(true)`) every socket of that user whose `sessionHash` is not `keep`, or, with
  `only`, just the sockets of that one session. Move the admin route's `disconnect()` onto it.
- `passwordRouter(deps, live?)` and `authRouter(deps, live?)` receive the live services like
  `adminUsersRouter`. After `POST /me/password` and `POST /me/signout-others`, call it with
  `keep` = this device's hash. After `POST /auth/logout` and after a sign-in that replaced
  `previous`, call it with `only` = the old session's hash.
- Connection-state recovery skips the middleware (`skipMiddlewares: true`). In
  `io.on('connection')`, when `socket.recovered` is true and `sessionHash` is set, look the
  session up again; if it is gone or expired, `socket.disconnect(true)`. This closes the gap where
  a session ends while its socket is briefly offline.

**Tests:** a socket signed in on session A stays connected after A changes the password, a socket
on session B is disconnected; logout disconnects only that session's sockets; a recovered socket
whose session was deleted is disconnected; guests are untouched.

## [x] S02 – Optional allowed host names

**Goal:** An operator can list the host names the server answers to, which stops DNS rebinding.

**Files:** `apps/server/src/config.ts`, `http/origin.ts` (+ test), `app.ts`, `realtime/io.ts`,
`apps/server/.env.example`, `docs/ARCHITECTURE.md` env table, `README.md` (deployment section).

- New env `ALLOWED_HOSTS`: comma list like `ADMIN_ALLOWED_IPS`, entries are `host` or `host:port`,
  compared lower-case. Empty (the default) = any host, so existing installs keep working.
- New `hostAllowed(host, allowed)` in `origin.ts`. A middleware before `requestLog` on `/api` and
  the `allowRequest` of Socket.IO refuse other hosts: 421 `FORBIDDEN` "Unknown host name." for
  REST, `false` for sockets. Log a `securityEvent('host refused', { host, ip })`.
- Static files and `index.html` in production pass the same check.
- Document it in `.env.example` with an example (`ALLOWED_HOSTS=sushi.school.lan,192.168.1.20:3000`)
  and say in the README that LAN installs should set it.

**Tests:** empty list allows all; a listed host passes with any case; an unlisted host gets 421
on `/api/me` and a refused socket; behind `TRUST_PROXY` the forwarded host is the one checked.

## [x] S03 – Throttle busy socket events

**Goal:** One client cannot flood the server with join attempts, emotes or progress.

**Files:** `apps/server/src/realtime/createLimits.ts` (+ test), `realtime/handlers/rooms.ts`,
`realtime/handlers/raid.ts`, `realtime/handlers/emotes.ts`, `realtime/handlers/race.ts`.

- Extend `CreateLimits` with `join(playerKey)`: at most 30 `room:join` + `raid:join` per player per
  minute together; past it, `RATE_LIMITED` "Too many tries. Wait a minute." Count failed joins too
  (that is what guessing room codes looks like).
- `race:emote`: a per-socket check of `EMOTE_COOLDOWN_MS` **before** `checkEmote`, so a spam of
  emotes does not cost a settings read and a database query each. Reply with the same error the
  race's own cooldown gives.
- `race:progress` and `raid:word`: per-socket, drop (silently, like invalid payloads) anything
  beyond 40 events per second. Keep the counter in a small closure per socket, not in a global map.
- Use `createRateLimiter` where a window fits; it already logs `securityEvent('rate limited')`.
  Do not log every dropped progress event, only the first per window.

**Tests:** the 31st join in a minute is refused and works again after the window (fake timers);
a second emote inside the cooldown never reaches the database (spy on `prisma.unlock`); 50
progress events in one second reach `manager.progress` 40 times; a normal race in the existing
integration tests still passes.

## [ ] S04 – Limit parallel password hashing

**Goal:** A burst of sign-ins cannot run the server out of memory.

**Files:** `apps/server/src/auth/password.ts` (+ test), `http/routes/auth.ts`.

- In `password.ts`, a small queue around `derive`: at most 4 hashes at once (`HASH_PARALLEL`),
  others wait in order. With more than 64 waiting, refuse at once with
  `HttpError(503, 'RATE_LIMITED', 'The server is busy. Try again in a moment.')`.
- `hashPassword` and `verifyPassword` both go through it, so signup, login, confirm, password
  change and the admin reset are all covered. Tests and scripts keep working unchanged.
- The `dummyHash` for unknown users goes through it too, so unknown and known names still take the
  same time.

**Tests:** with 10 calls started together, no more than 4 `scrypt` calls run at once (mock
`scrypt` with controllable promises); the 65th waiting call gets 503; results are unchanged.
