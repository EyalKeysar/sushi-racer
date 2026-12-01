# CLAUDE.md – Sushi Racer

## Project summary

Sushi Racer is a real-time multiplayer typing race game. Racers are sushi pieces riding conveyor belts to the chef's counter, and typing a public-domain passage correctly moves your sushi forward. Modes: practice (solo), public races (bots fill empty slots), private rooms via link/code, guest play, local accounts with stats and leaderboards.
**Hard constraint:** everything runs on-prem and **offline**. Never add CDNs, Google Fonts URLs, external APIs, telemetry, OAuth or email. Fonts come from `@fontsource` packages.
**No anti-cheat:** don't add paste blocking, result validation, bot detection or verification tests. The server trusts client progress and keystroke counts (ARCH §9).

Specs (the source of truth, read only the sections your task references):

- `docs/PRD.md`: features, formulas, timings, edge cases
- `docs/DESIGN.md`: tokens, screens, components, sushi SVGs, animations, a11y
- `docs/ARCHITECTURE.md`: layout, schema, REST, Socket.IO events, state machine, input handling and results, deployment
- `docs/HANDOFF.md`: current state, order of work, agent orchestration, when to stop and ask. **Read it first.**
- `docs/FEATURE_PLAN.md` and `docs/wave2/*.md`: **the current task list** and its specification; for new features they override the documents above
- `docs/TASKS.md`: the first build (finished apart from T33). Do not take work from it
- `docs/RESEARCH.md`: background only
- `docs/passages.json`: race passages (copied to `apps/server/prisma/passages.json`)

## Stack

- npm workspaces monorepo: `apps/web` (`@sushi/web`), `apps/server` (`@sushi/server`), `packages/shared` (`@sushi/shared`, consumed as TS source)
- Web: React 19, Vite 6, TypeScript, Tailwind v4 (`@tailwindcss/vite`), React Router 7, socket.io-client
- Server: Node 22.12+, Express 5, Socket.IO 4.8, zod, Prisma 6 with SQLite (all environments), tsx (dev), tsup (build)
- Tests: Vitest (+ Testing Library, jsdom, supertest), Playwright (one e2e test)

## Commands (run from the repo root)

| Purpose                             | Command                                                                                                     |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Install                             | `npm install` (first time: also `copy apps\server\.env.example apps\server\.env`, then `npm run db:deploy`) |
| Dev (web :5173 + server :3000)      | `npm run dev`                                                                                               |
| Unit/integration tests              | `npm test`                                                                                                  |
| One workspace's tests               | `npm test -w @sushi/shared` (or `@sushi/server`, `@sushi/web`)                                              |
| Lint                                | `npm run lint`                                                                                              |
| Typecheck                           | `npm run typecheck`                                                                                         |
| Format                              | `npm run format`                                                                                            |
| Build                               | `npm run build`                                                                                             |
| Run production build                | `npm start` (with `NODE_ENV=production` in `apps/server/.env`)                                              |
| DB migrate (dev, creates migration) | `npm run db:migrate`                                                                                        |
| DB deploy + seed                    | `npm run db:deploy`                                                                                         |
| E2E                                 | `npx playwright install chromium` (once), then `npm run e2e`                                                |

"Standard checks" = the commands in `docs/FEATURE_PLAN.md` §4 (after task P01: `npm run check`).
The dev machine is Windows (PowerShell). Use cross-platform npm scripts. Never write `rm -rf` or `export` in npm scripts. Use Node APIs or packages instead.

## Coding conventions

- TypeScript strict mode everywhere. Use no `any` (prefer `unknown` + narrowing). ESM only. Imports have no extension.
- Shared contracts (constants, types, Socket.IO event maps, engine, formulas) live **only** in `@sushi/shared`. Never duplicate a constant or formula in web/server; import it.
- Use the exact names from the docs: file paths, event names, constants, CSS tokens, error codes, UI strings.
- Server: validate every request body and socket payload with zod. Throw `HttpError` (REST) or `GameError` (sockets) with an `ErrorCode`. Never leak stack traces to clients. Log with `logger.ts`, never `console.log` directly.
- Race logic stays in `apps/server/src/race/` and must not import Socket.IO. It talks through the `RaceEmitter` interface so it stays unit-testable with fake timers.
- Web: function components and hooks only. Style with Tailwind utility classes mapped to design tokens (`bg-surface`, `text-muted`, …). No hard-coded hex colours except inside original SVG art (sushi, scenery, cosmetics), theme and cosmetic data files, and the DESIGN-specified medal colours. Use no new UI or chart libraries.
- Accessibility is part of "done": labels, focus rings, keyboard operation, reduced-motion handling (DESIGN §9).
- Tests sit next to the code (`*.test.ts(x)`), except server integration helpers in `apps/server/test/`. Every task adds or updates tests for what it builds.
- Keep files focused (aim for < 300 lines). Add a dependency only if the task or ARCHITECTURE §2 lists it.
- Do not edit generated files (`prisma/migrations/*` other than via Prisma, `dist/`).
- Formatting: Prettier (`singleQuote`, `semi`, `printWidth 100`, `trailingComma all`).

## Workflow (follow exactly)

1. Follow `docs/FEATURE_PLAN.md` §2: take the **first** task whose heading starts with `## [ ]`, in the file order it lists.
2. Do **only** that task. Do not start the next one or "improve" unrelated code. An orchestrating session runs several tasks in a row only when the user asks.
3. Read only what the task references, plus this file, `docs/HANDOFF.md` and the plan.
4. Implement it, keeping the app runnable. Change the architecture or design only as the task says. If a spec seems wrong, contradictory or is missing something you need, **stop and tell the user** (what, where, your suggested fix) instead of improvising.
5. Run the task's verification commands and fix any failures. If something still fails and you can't fix it within the task's scope, stop and report the failure. Do not check the task off.
6. Check the task off in its plan file by changing `## [ ]` to `## [x]`. In the docs, change only that and `docs/wave2/NOTES.md`.
7. Commit with the message `<TaskID>: <title>`, staging only the files you changed. Push only when asked.
8. Stop and give a 3-line summary: what you built · verification result · anything the user must do manually (or "nothing").

When you work as an implementer or reviewer agent under an orchestrator, `docs/HANDOFF.md` §6 limits what you do (for example, implementers never commit).

## Gotchas

- Prisma SQLite has no enums here. Status/mode fields are strings typed by the unions in `@sushi/shared/types`.
- `DATABASE_URL="file:./sushi.db"` is relative to `apps/server/prisma/`.
- Helmet must keep HSTS and `upgrade-insecure-requests` disabled, because LAN installs use plain HTTP (ARCH §8.3).
- Cookies use `secure: false` unless `COOKIE_SECURE=true`.
- The typing input must use a native `beforeinput` listener (ARCH §9.1), not React's `onBeforeInput`.
- Server timers: always use `config.timings` for countdown/fill durations so e2e overrides work.
