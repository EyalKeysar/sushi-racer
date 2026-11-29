# Sushi Racer

![A public race in progress: three sushi racers on conveyor belts above the passage being typed](docs/images/race.png)

## What it is

A real-time typing race you host yourself. Racers are sushi pieces on conveyor belts; typing a
public-domain passage correctly moves yours toward the chef's counter.

- Practice alone, race in public (bots fill empty seats), or open a private room and share a link
- Guest play, local accounts, profiles and a leaderboard
- Runs entirely on one machine on your network. **No internet is needed while it runs**: no
  external services, fonts or telemetry

There is deliberately no anti-cheat: it is meant for people who trust each other.

## Screenshots

The names and scores below are demo data.

### Home

![Home page with buttons to race now, race friends or practice, a room code box and your stats](docs/images/home.png)

### Race results

![Results page showing your place, WPM, accuracy and time next to the table of all racers](docs/images/results.png)

### Typing report

After each race, see which words and keys slowed you down and how your speed changed.

![Typing report: passage coloured from red (slow) to green (fast), speed over time graph and keyboard with error rate per key](docs/images/typing-report.png)

### Leaderboard and profile

![Leaderboard ranking racers by best race, with accuracy and number of races](docs/images/leaderboard.png)

![Profile page with average and best WPM, accuracy and a WPM history chart](docs/images/profile.png)

## Requirements

- Node.js **22.12 or newer** (22 LTS) with npm
- Internet access **once**, to install packages (or see [Offline install](#offline-install-options))

## Quick start (development)

PowerShell, from the project folder:

```powershell
npm install
```

```powershell
Copy-Item apps\server\.env.example apps\server\.env
```

```powershell
npm run db:deploy
```

```powershell
npm run dev
```

Open <http://localhost:5173>. The web app runs on port 5173 and forwards API and socket traffic to
the server on port 3000. (On macOS or Linux use `cp` instead of `Copy-Item`.)

| Command                              | What it does                                 |
| ------------------------------------ | -------------------------------------------- |
| `npm run check`                      | format check, lint, typecheck and tests      |
| `npm run check:fix`                  | format the files, then run `check`           |
| `npm test`                           | unit and integration tests                   |
| `npm run lint` / `npm run typecheck` | static checks                                |
| `npm run build`                      | production build                             |
| `npm run e2e`                        | browser tests in Playwright's Chromium       |
| `npm run e2e:edge`                   | browser tests in the installed Edge          |
| `npm run db:migrate`                 | create a migration after changing the schema |

GitHub runs the checks and the build on Linux and Windows, and the browser tests on Linux, for every
push to `main` and every pull request (`.github/workflows/ci.yml`). The app itself never needs the
internet.

## Run on a LAN (production)

1. `npm ci`
2. Copy `apps/server/.env.example` to `apps/server/.env` and set `NODE_ENV=production`
3. `npm run build`
4. `npm run db:deploy` (creates `apps/server/prisma/sushi.db` and loads the passages)
5. `npm start`

Everyone on the network opens `http://<host-ip>:3000`. Find the host's address with `ipconfig`
(Windows) or `ip addr` (Linux). Invite links shown in private rooms use whatever address the host
opened, so open the app by IP address (not `localhost`) before sharing a link.

### Settings (`apps/server/.env`)

| Variable        | Default           | Meaning                                               |
| --------------- | ----------------- | ----------------------------------------------------- |
| `NODE_ENV`      | `development`     | `production` makes the server serve the built web app |
| `HOST`          | `0.0.0.0`         | address to listen on                                  |
| `PORT`          | `3000`            | port for web, API and sockets                         |
| `DATABASE_URL`  | `file:./sushi.db` | SQLite file, relative to `apps/server/prisma/`        |
| `COOKIE_SECURE` | `false`           | `true` only when served over HTTPS                    |
| `TRUST_PROXY`   | `false`           | `true` behind a reverse proxy                         |
| `LOG_LEVEL`     | `info`            | `debug`, `info`, `warn` or `error`                    |

## Firewall

Allow inbound TCP 3000 on the host. Windows (PowerShell as Administrator):

```powershell
New-NetFirewallRule -DisplayName "Sushi Racer" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
```

Linux with ufw: `sudo ufw allow 3000/tcp`.

## Auto-start

Do the production steps above once first.

### Windows (Task Scheduler)

1. Open **Task Scheduler** → **Create Task…**
2. **General:** name it `Sushi Racer`; choose **Run whether user is logged on or not**
3. **Triggers:** New → **At startup**
4. **Actions:** New → **Start a program**
   - Program/script: `C:\Program Files\nodejs\npm.cmd`
   - Add arguments: `start`
   - Start in: the project folder, for example `C:\sushi-racer`
5. **Settings:** untick **Stop the task if it runs longer than**; tick **If the task fails,
   restart every** 1 minute
6. Save, then right-click the task → **Run**

### Linux (systemd)

`/etc/systemd/system/sushi-racer.service`:

```ini
[Unit]
Description=Sushi Racer
After=network.target

[Service]
Type=simple
User=sushi
WorkingDirectory=/opt/sushi-racer
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now sushi-racer
journalctl -u sushi-racer -f
```

The `sushi` user needs write access to `apps/server/prisma/`.

## Offline install options

### Windows zip (nothing to install)

On a Windows 64-bit machine with the packages installed (stop the dev server first):

```powershell
npm run package:offline
```

This writes `release\sushi-racer-offline-win-x64.zip`. It contains Node.js, the built app and
`.bat` files to start the server, back up, reset a password and make an administrator. Copy it
to the offline computer, extract it and follow `README-OFFLINE.txt`. To check a build, extract
the zip into an empty folder and run
`node scripts\package-offline\verify.mjs <folder>\sushi-racer .`

### Docker

On a machine with internet access:

```bash
docker compose build
docker save sushi-racer:latest -o sushi-racer.tar
```

Copy `sushi-racer.tar` and `docker-compose.yml` to the offline machine, then:

```bash
docker load -i sushi-racer.tar
docker compose up -d --no-build
```

The database lives in the `sushi-data` volume and survives upgrades. Migrations and passage
loading run automatically each time the container starts.

### Copy a prepared folder (no Docker)

On an online machine with the **same operating system and CPU architecture** as the target:

```bash
npm ci
npm run build
```

Copy the whole project folder, **including `node_modules`**, to the offline machine, create
`apps/server/.env`, then run `npm run db:deploy` and `npm start`. The database engine is
platform-specific, which is why the OS and architecture must match.

## Admin tasks

### Make an administrator

Administrators get the control room and the passage studio. Sign up in the app first, then run
this on the server. It is the only way to create an administrator.

```powershell
npm run admin:promote -w @sushi/server -- <username>
```

### Reset a password

There is no email, so an administrator resets passwords. This also signs the user out everywhere.

```powershell
npm run admin:reset-password -w @sushi/server -- <username> <newPassword>
```

Passwords are 8–72 characters. The new password stays in your shell history, so ask the user to
treat it as temporary.

### Back up and restore

Safe while the server is running:

```powershell
npm run db:backup -w @sushi/server
```

The copy appears in `apps/server/backups/sushi-YYYYMMDD-HHmmss.db`. To restore: stop the server,
replace `apps/server/prisma/sushi.db` with the backup, delete any `sushi.db-wal` and
`sushi.db-shm` next to it, and start the server again.

In Docker:

```bash
docker compose exec sushi-racer npm run db:backup -w @sushi/server
docker compose cp sushi-racer:/app/apps/server/backups ./backups
```

### Add or retire passages

Edit `apps/server/prisma/passages.json`. Each entry needs a unique `id`, `title`, `author`,
`year` and `text`. Text must be plain printable ASCII (straight quotes, no line breaks or double
spaces), 20–450 characters. Use only public-domain or your own text. To retire a passage, add
`"active": false` rather than deleting it (old results refer to it). Then:

```powershell
npm run db:seed
```

Restart the server so it reloads the list. In Docker, rebuild the image after editing the file.

## Troubleshooting

| Problem                                                                        | Fix                                                                                  |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `EADDRINUSE` – port 3000 in use                                                | Stop the other program, or set `PORT` in `apps/server/.env`                          |
| `EPERM … query_engine-windows.dll.node` while building or installing (Windows) | The running server has the file open. Stop it, then run the command again            |
| `Query engine … could not be found` / engine mismatch                          | `node_modules` was copied from another OS or CPU. Run `npm ci` on a matching machine |
| `No active passages. Run npm run db:deploy.`                                   | Run `npm run db:deploy`                                                              |
| Logged out immediately, or sign-in "does nothing" over plain HTTP              | Set `COOKIE_SECURE=false` (browsers drop secure cookies on HTTP)                     |
| Others on the network can't connect                                            | Check the firewall rule, use the host's IP address, and keep `HOST=0.0.0.0`          |
| `Web app is not built. Run npm run build.`                                     | Run `npm run build` before `npm start`                                               |

Races are held in memory: restarting the server cancels races in progress. Saved results,
accounts and passages are kept in the database. One server comfortably handles a few hundred
racers at once.
