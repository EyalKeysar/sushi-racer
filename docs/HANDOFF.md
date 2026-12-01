# Handoff – Sushi Racer (written 2026-11-29)

You are taking over Sushi Racer to build **8 infrastructure tasks and then 18 new features (35
tasks)**. This document tells you the state of the project, the order of work, how to run agents,
and when to stop. Read all of it once, then keep §4–§6 at hand.

## 1. Start here

**Start prompt** (the owner pastes this):

> You are the orchestrator for Sushi Racer. Read docs/HANDOFF.md, then CLAUDE.md, then
> docs/FEATURE_PLAN.md. Do the pre-flight checks in HANDOFF §5. Then complete ONE task from the
> plan using the agent workflow in HANDOFF §6, and report. Do not push. Stop and ask me whenever
> HANDOFF §9 says to.

To let it run further, the owner changes "ONE task" to "tasks one after another until the end of
phase N" (or similar).

**Reading order**

| Document | What it gives you | When |
| -------- | ----------------- | ---- |
| this file | state, order, orchestration | every session |
| `CLAUDE.md` | stack, commands, coding conventions | every session |
| `docs/FEATURE_PLAN.md` | workflow, rules, recipes, traps | every session |
| `docs/wave2/<phase>.md` | the specification of your task | the "Before you start" part and your task only |
| `docs/wave2/NOTES.md` | what earlier sessions changed or learned | every session |
| `docs/PRD.md`, `DESIGN.md`, `ARCHITECTURE.md` | how the existing app is meant to work | only the section you need |
| `docs/TASKS.md` | the first build (finished) | do not take work from it |

## 2. What exists today

A working, offline, on-prem multiplayer typing race: practice, public races with bots, private
rooms, guests and local accounts, profiles, leaderboard, a typing report after each race (speed
heatmap, speed graph, keyboard errors), light and dark themes, mobile spectating.

| Fact | State on 2026-11-29 |
| ---- | ------------------- |
| Last code commit | `d4af205` on `main` (the plan and this handoff were written after it) |
| Remote | `origin` = `https://github.com/EyalKeysar/sushi-racer.git`, **public** |
| Unit and integration tests | 228 pass: 45 shared, 77 server, 106 web |
| Format and typecheck | pass |
| Lint | passes with 1 warning (fixed in P01) |
| End-to-end test | `e2e/race.spec.ts` passes with the installed Edge. The official Chromium run (TASKS T33) was never done: it needs a download the owner has not approved |
| Docker files | present, never tested (Docker is not installed) |
| Offline Windows zip | built once by hand; the script moves into the repository in F14 |

Local things that are **not** in git; leave them alone:

- `trailer/` – a large video of the owner's. Never commit, move or delete it.
- `release/` – the built offline zip (ignored).
- `apps/server/.env` and `apps/server/prisma/sushi.db` – the owner's settings and data, including
  a test account. Never reset, delete or overwrite them.

## 3. Order of work

Strictly in this order. Each task's **Depends on** line assumes it.

| Phase | File | Tasks in order | Extra care |
| ----- | ---- | -------------- | ---------- |
| 0 Infrastructure | `0-foundations.md` | P01 check command · P02 end-to-end tests · P03 CI · P04 result saving · P05 race rules · P06 solo run · P07 mode list · P08 server factory | **High** for P04–P08: refactors |
| 1 Modes | `1-modes.md` | F01 rules · F02 Sudden Death · F03 Fog · F04 Daily · F05 text engines · F06 Endless Belt | High: F01, F05 |
| 2 Admin, content | `2-admin-content.md` | F07 roles · F08 admin API · F09 studio API · F10 admin screens · F11 studio screens · F12 code engine · F13 code screens · F14 offline zip | High: F07, F08 (permissions), F12 (typing engine) |
| 3 Training | `3-training.md` | F15 history · F16 coach · F17 dojo · F18 X-ray · F19 boss rules · F20 boss screen | – |
| 4 Looks, rewards | `4-looks-rewards.md` | F21 themes · F22 scenery · F23 theme studio · F24 achievements · F25 wardrobe · F26 emotes · F27 photo finish | High: F23 (untrusted input) |
| 5 Big games | `5-big-games.md` | F28 defense rules · F29 defense screen · F30 raid server · F31 raid screen · F32 run rules · F33 run saves · F34 run screens · F35 release | High: F30, F34 |

**Checkpoints.** After P08, F06, F14, F20, F27 and F35, stop: run the full verification in §8,
summarise what players will notice, list anything untested, and wait for the owner.

**Size.** The tasks are meant for one agent session each. If an implementer cannot finish one,
split it into two parts yourself (rules and server first, screens second), commit each with
`<ID> (part 1)`, and only check the task off when all of it is done.

## 4. Environment

Windows 10, PowerShell, Node 22.23.5, npm 10. Run commands from the repository root.

```powershell
npm run dev
```

- Web on port 5173 (proxies to the API), API on 3000, end-to-end server on 3100.
- In the Claude desktop app, start servers with the preview tool using `.claude/launch.json`
  (`api` and `web`), not from a shell.
- `node` not found in a new shell:
  `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`
- **Stop the dev servers before `npm run build`, `npm run e2e:edge` or `prisma migrate dev`.**
  The running API locks Prisma's engine file (`EPERM … query_engine-windows.dll.node`).
- Before P02 there is no `e2e:edge` script; the existing test can be run with a temporary config
  that sets `channel: 'msedge'`.

**Known traps** (beyond FEATURE_PLAN §7)

1. Never edit files with PowerShell `Get-Content`/`Set-Content`: UTF-8 text gets garbled. Use the
   editing tool or a Node script.
2. Prisma refuses destructive commands from AI agents. Never work around it. Tests create a fresh
   database each run.
3. `npm install -w <workspace> <pkg>` may not record the dependency. (No task should need one.)
4. Keep a single Vite major version (6). Check with `npm ls vite` if web types break.
5. `docs/` is excluded from Prettier. Do not reformat the plan.
6. A public race whose only human finishes ends at once and bots become DNF. That is intended.

**Patterns already in place** (reuse them)

- Server: `Deps` is passed to route factories; throw `HttpError` or `GameError`; every socket
  payload has a zod schema in `realtime/schemas.ts`; race code talks through `RaceEmitter`.
- Server tests: `test/helpers.ts` (`makeDeps`, `createTestServer`, `connectClient`, `emitAck`),
  `test/fixtures.ts` (`createUser`, `createResult`); fake timers for races.
- Web: `lib/api.ts`, `lib/socket.ts` (`setSocketForTests`), `lib/clock.ts`, UI kit in
  `components/ui`, tests with `renderRoutes`, `mockFetch`, `createFakeSocket`.

## 5. Pre-flight (start of every session)

1. `git status` – the only untracked or modified items should be ones you can explain
   (`trailer/` is expected). Unexplained changes: stop and ask; they may be the owner's work.
2. `git log --oneline -5` – find the last finished task and compare with the checkboxes.
3. Read `docs/wave2/NOTES.md`.
4. Run the checks (`npm run check` after P01; before it, the four commands in FEATURE_PLAN §4).
   If they fail before you change anything, stop and report.
5. Identify your task: the first `## [ ]` heading in the order of §3.

## 6. Agent orchestration

### Roles

| Role | Who | May edit files | Job |
| ---- | --- | -------------- | --- |
| **Orchestrator** | the main session (you) | plan checkbox, NOTES, small fixes | pick the task, brief agents, verify, commit, report |
| **Implementer** | one fresh agent per task | yes | build the task and its tests |
| **Reviewer** | a fresh agent, never the implementer | **no** | compare the change with the specification |
| **Explorer** | optional, read-only | no | answer "where is X?" for large searches |

If you have no agent tool, play the roles yourself in sequence, and do the review as a separate
pass after rereading the task.

### The loop for one task

1. **Brief the implementer** (template below). Wait for it. Do not edit files while it works.
2. **Check its claims yourself.** `git status`, `git diff --stat`, run the checks and the task's
   Verify commands. An agent saying "tests pass" is not evidence.
3. **Send a reviewer** (template below).
4. **Fix.** Give the findings to the same implementer (it has the context), or to a new agent with
   the findings. At most **two** fix rounds; then stop and ask the owner.
5. **Try it in a browser** when the task has screens (§7). You do this, not the implementer.
6. **Finish:** check the box, add to NOTES.md, stage the changed files by name, commit
   `<ID>: <title>`.
7. **Report** (§10). Continue only if the owner asked for more than one task. Between tasks,
   start with fresh context where you can; everything needed is in the repository.

### Rules for running agents

- **One writer at a time.** Tasks share the database schema, shared types, constants, the router
  and the mode list, and two migrations made in parallel conflict. Do not implement tasks in
  parallel.
- Parallel is fine for read-only work: reviewers with different focuses (high-care tasks: one for
  the specification, one for tests and edge cases), or explorers.
- Do not use separate git worktrees by default: a new worktree has no `node_modules`, `.env` or
  database. They also only see committed files.
- Every agent starts with no memory. Its brief must name the task ID, the files to read and what
  to return. Never write "as discussed" or "based on the findings".
- Agents never push, download, install packages, delete data or change git configuration.
- Run agents in the foreground, or wait for their completion notice. Never guess their result.
- Model choice is the owner's. If you may choose, use your strongest model for reviews of
  high-care tasks.

### Brief: implementer

```text
Implement exactly one task of Sushi Racer: <ID> – <title>.
Repository root: <path>. Windows, PowerShell.
Read first: CLAUDE.md; docs/FEATURE_PLAN.md (all); docs/HANDOFF.md §4; docs/wave2/NOTES.md;
the "Before you start" section and the <ID> section of docs/wave2/<file>. Read every file the
task lists before changing it.
Rules: names written in code in the plan are exact. Offline only, no anti-cheat, no new
dependencies. Do not build anything from other tasks. If the specification is missing something
or contradicts the code, stop and report it instead of inventing.
Write the tests the task lists. Run the checks in FEATURE_PLAN §4 and the task's Verify commands.
Do NOT commit, push, tick the plan, or start dev servers.
Reply with: files changed; each check command and its result (paste failing output); tests added;
anything you did differently from the plan and why; open questions.
```

### Brief: reviewer

```text
Review the uncommitted changes in <path> against task <ID> in docs/wave2/<file>.
Do not edit any file. Read CLAUDE.md, docs/FEATURE_PLAN.md §3 and the task, then `git diff` and
every new file.
Report only real problems, most serious first, each with file:line, what is wrong, and an input or
sequence that shows it. Check in particular:
1. every requirement of the task is present, with exact names, numbers and UI strings;
2. nothing from other tasks, no new dependency, no external URL, no anti-cheat;
3. server input validation and permission checks;
4. accessibility: labels, keyboard use, focus, reduced motion;
5. timers and listeners cleaned up; socket pages keep the deferred leave;
6. migrations keep existing data;
7. tests would fail if the feature broke; no existing assertion was weakened or removed;
8. for refactors (P04–P08): behaviour is unchanged.
If there are none, say "No problems found" and list what you checked.
```

### Brief: fix

```text
A review of task <ID> found these problems: <paste findings>.
Fix only these. If one is wrong, explain why with evidence instead of changing code.
Rerun the checks and report as before.
```

### Judging the results

- Verify each finding before acting; reviewers can be wrong.
- Be suspicious of: weakened or deleted assertions, `eslint-disable`, `any`, skipped tests,
  copied constants, a file excluded from a check, "temporary" workarounds. Undo or justify each.
- `git diff` must contain only files the task plausibly touches.

## 7. Trying it in a browser

- Start `api` and `web` (preview tool, or `npm run dev`), open `http://localhost:5173`.
- Use test accounts you create for the purpose on this local app. Do not use the owner's accounts.
- Two players: open a room, then either use a second browser profile, or copy
  `docs/wave2/reference/friend.mjs.txt` to a temporary folder as `friend.mjs` and run
  `node <folder>/friend.mjs <ROOMCODE>` from the repository root.
- Check: the happy path; keyboard only; reduced motion; light and dark (all worlds after F21);
  a 375 px wide window; the browser console and server log for errors.
- For admin tasks, promote your test account with `admin:promote` and check that a normal account
  cannot see the pages.
- Stop the dev servers afterwards.
- Say exactly what you did and did not try.

## 8. Checkpoint verification

1. `npm run check`, `npm run build`, `npm run e2e:edge`.
2. Upgrade test: copy a database from before the phase to a temporary file, run
   `npm run db:deploy` with `DATABASE_URL` pointing at the copy, and check old accounts and
   results. Never experiment on the owner's database.
3. A browser pass over every new screen (§7).
4. `git log` shows one commit per task and the boxes match.
5. Report to the owner and wait.

## 9. Stop and ask the owner when

- the specification is missing something, contradicts the code, or looks wrong;
- you would need a new dependency, any download, or an internet service;
- you would delete or reset data, or run a destructive command;
- you want to push, publish, or change repository or machine settings (pushing is also what
  starts the CI added in P03);
- an existing test assertion would have to change in a refactor task;
- two fix rounds did not resolve a problem, or checks fail for reasons outside the task;
- there are changes in the working folder you did not make.

Ask in one message: what happened, where, the options, your recommendation.

## 10. Reporting

After each task, three lines:

```text
<ID> <title>: <what was built>
Verified: <commands and results; what was tried in the browser; what was not>
You need to: <manual step, question, or "nothing">
```

Append to `docs/wave2/NOTES.md` only what a later session needs: deviations the owner approved,
new traps, files that moved. A few lines per task; no diary.

## 11. The owner's standing wishes

- Everything runs **on-prem with no internet**. This outranks convenience.
- **No anti-cheat.**
- English only.
- Competition features, dictation and the "Infinity" text generator are out of scope.
- Commit messages follow the plan; add whatever attribution lines your own tool requires.
- The repository is public: never commit personal data, local paths, databases or `.env` files.
