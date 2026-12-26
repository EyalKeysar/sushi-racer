# Sushi Racer

![A public race in progress: three sushi racers on conveyor belts above the passage being typed](docs/images/race.png)

## What it is

A real-time typing race you host yourself. Racers are sushi pieces on conveyor belts; typing a
public-domain passage correctly moves yours toward the chef's counter.

- Race, practise alone, team up against a boss or play a typing campaign
- Guest play, local accounts, profiles, leaderboards, achievements and rewards
- A control room for whoever runs the server, and a studio for adding your own texts
- Runs entirely on one machine on your network. **No internet is needed while it runs**: no
  external services, fonts or telemetry

Playing needs a physical keyboard; phones and tablets can watch races. There is deliberately no
anti-cheat: it is meant for people who trust each other.

## Download and run

Get the files from the [latest release](https://github.com/EyalKeysar/sushi-racer/releases/latest):

| You have               | Download                                               | Then                                                                                          |
| ---------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Windows (64-bit)       | `sushi-racer-offline-win-x64.zip`                      | Extract it and double-click `start-server.bat`. Nothing to install                            |
| Docker                 | `sushi-racer-docker-….tar.gz` and `docker-compose.yml` | Follow [Docker](#docker)                                                                      |
| The source and Node.js | this repository                                        | On Windows double-click `start.bat` to try it, or see [Quick start](#quick-start-development) |

Players on the same network open `http://<server-ip>:3000`. Before others play, read
[Security on the LAN](#security-on-the-lan).

## Ways to play

Everything except private rooms is on the **Play** page.

| Mode                | What you do                                                                                     |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| Public race         | Race whoever else is online. Bots fill empty seats                                              |
| Private room        | **Race friends** on the home page: share a link or a six-character code and set the table rules |
| Practice            | Type alone: Classic, Sudden Death or Fog of Rice, with a difficulty filter and a finger guide   |
| Daily Special       | One passage a day, the same for everyone, one try. Streaks and a daily board                    |
| Endless Belt        | Stay ahead of the chef's chopsticks, which keep getting faster                                  |
| Code Kitchen        | Type real Python, JavaScript or C, with automatic indentation                                   |
| Belt Defense        | Serve hungry customers by typing their words, and build towers, wave after wave                 |
| Sushi Run           | A three-act campaign: pick a path through races, fog, defenses and bosses, and collect relics   |
| Hungry Chef (co-op) | One to six players wear down a boss together, block its attacks and rescue each other           |
| Sensei's Dojo       | A coach finds the keys that slow you down and writes drills for them                            |
| Weakness Boss       | Fight a boss built from your own weakest keys                                                   |

**Table rules** for private rooms: _Sudden Death_ (one wrong key and you're out), _Fog of Rice_
(the text hides and you type from memory: Mist, Fog or Whiteout) and _Code Kitchen_ (race on
code). Only prose typed with the text visible counts toward your speed statistics.

### After and around the race

- **Typing report:** words and keys that slowed you down, speed over time, and a finger X-ray
  with a replay (it assumes standard touch typing on a QWERTY keyboard)
- **Photo finish:** when two racers finish within half a second, a slow-motion replay with a
  picture you can save
- **Emotes:** quick reactions in races and raids (`Alt+1` to `Alt+8`), with a mute button
- **Achievements and wardrobe** (accounts): 22 feats unlock sushi skins, accessories, plates,
  belts, trails and extra emotes
- **Worlds:** change the whole look from the header, from Neon Tokyo to a hacker terminal.
  **Reduce motion** is in the account menu

### Theme studio

**Theme studio**, in the account menu, starts from any world and lets you change each colour, the
belt, the scenery and the particles, with a live preview and a readability check. Anyone can
export a theme to a file and import one. Accounts can save up to 20 themes and share them with
everyone on the server; a theme that is hard to read cannot be shared.

## Screenshots

The names and scores below are demo data.

### Home and Play

![Home page with buttons to race now, race friends or practice, a room code box and your stats](docs/images/home.png)

![Play page listing every mode, grouped into race, solo, co-op and training](docs/images/play.png)

### Race results and typing report

![Results page showing your place, WPM, accuracy and time next to the table of all racers](docs/images/results.png)

![Typing report: passage coloured from red (slow) to green (fast), speed over time graph and keyboard with error rate per key](docs/images/typing-report.png)

### Leaderboard and profile

![Leaderboard ranking racers by best race, with accuracy and number of races](docs/images/leaderboard.png)

![Profile page with average and best WPM, accuracy and a WPM history chart](docs/images/profile.png)

### Games

![Belt Defense: customers with words above their heads walking along a zigzag belt past six tower spots](docs/images/defense.png)

![Hungry Chef raid: the chef with a health bar, the word stream, the team with their hearts and the emote bar](docs/images/raid.png)

![Sushi Run map: floors of races, fog, shops and tea breaks leading up to a boss, with freshness and coins](docs/images/run.png)

### Training

![Sensei's Dojo: a table of weak keys with advice and two hands showing the error rate of each finger](docs/images/sensei.png)

![Weakness Boss: a red demon with a health bar and the player's three hearts](docs/images/boss.png)

### Worlds, theme studio and control room

![A race in the Neon Tokyo world](docs/images/worlds.png)

![Theme studio with colour inputs, a live preview and a readability check](docs/images/themes.png)

![Control room, Players tab: search and, for each player, reset password, sign out, rename and delete](docs/images/admin.png)

## Requirements

- Node.js **22.12 or newer** (22 LTS) with npm
- Internet access **once**, to install packages (or see [Offline install](#offline-install-options))

The Windows zip and the Docker image from a release bring their own Node.js.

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

On Windows, `start.bat` does all of this: it installs what is missing, starts the game and opens the
browser.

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

### Load test

With a server running, this fills it with 10 raids of 6 scripted players for 3 minutes and reports
errors and how quickly the server still answers. It fails on any error or an answer that takes
200 ms or more. Every scripted player is a new guest, so use a test server, not one whose database
you care about.

```powershell
node scripts/load-test.mjs http://localhost:3000
```

`--rooms`, `--players` and `--seconds` change the size of the test.

## Run on a LAN (production)

1. `npm ci`
2. Copy `apps/server/.env.example` to `apps/server/.env` and set `NODE_ENV=production`
3. `npm run build`
4. `npm run db:deploy` (creates `apps/server/prisma/sushi.db` and loads the passages)
5. `npm start`

Everyone on the network opens `http://<host-ip>:3000`. Find the host's address with `ipconfig`
(Windows) or `ip addr` (Linux). Invite links shown in private rooms use whatever address the host
opened, so open the app by IP address (not `localhost`) before sharing a link.

### Upgrading

Accounts, results and the leaderboard are kept. [Back up](#back-up-and-restore) first, then stop
the server, get the new code and run:

```powershell
npm ci
```

```powershell
npm run build
```

```powershell
npm run db:deploy
```

```powershell
npm start
```

`db:deploy` applies the database changes and loads new passages. For the Windows zip, follow
"Upgrading" in its `README-OFFLINE.txt`. In Docker this happens when the new image starts.

### Settings (`apps/server/.env`)

| Variable            | Default           | Meaning                                                                               |
| ------------------- | ----------------- | ------------------------------------------------------------------------------------- |
| `NODE_ENV`          | `development`     | `production` makes the server serve the built web app                                 |
| `HOST`              | `0.0.0.0`         | address to listen on; the LAN card's own address keeps other networks out             |
| `PORT`              | `3000`            | port for web, API and sockets                                                         |
| `DATABASE_URL`      | `file:./sushi.db` | SQLite file, relative to `apps/server/prisma/`                                        |
| `COOKIE_SECURE`     | `false`           | `true` only when served over HTTPS                                                    |
| `TRUST_PROXY`       | `false`           | `true` behind a reverse proxy                                                         |
| `LOG_LEVEL`         | `info`            | `debug`, `info`, `warn` or `error`                                                    |
| `ADMIN_ALLOWED_IPS` | (any)             | addresses or subnets that may open the control room, e.g. `127.0.0.1,::1,10.0.5.0/24` |
| `ALLOWED_ORIGINS`   | (none)            | extra page addresses allowed to call the server; its own address always is            |
| `ALLOWED_HOSTS`     | (any)             | names and addresses players type to reach the server, e.g. `sushi.lan,10.0.5.2:3000`  |

Sign-ups, emotes and who may use the passage studio are switched in the
[control room](#control-room).

## Firewall

Allow inbound TCP 3000 on the host, from the local network only. Windows (PowerShell as
Administrator):

```powershell
New-NetFirewallRule -DisplayName "Sushi Racer" -Direction Inbound -Protocol TCP -LocalPort 3000 -RemoteAddress LocalSubnet -Action Allow
```

Linux with ufw (use your subnet): `sudo ufw allow from 192.168.1.0/24 to any port 3000 proto tcp`.

## Security on the LAN

The server is built for an isolated network: no internet, no HTTPS, no email. Built in:
hashed passwords and sessions, a secret guest cookie, sign-in limits per address and per
account, same-origin checks on changes and sockets, the password asked again before
control-room changes (after 15 minutes), admin sessions ending after 8 idle hours, and
security events in the log. The operator should also:

- **Listen on one network.** Set `HOST` to the LAN card's address and keep the firewall rule
  limited to `LocalSubnet`.
- **Limit the control room** to the IT room or the server itself with `ADMIN_ALLOWED_IPS`.
- **List the server's names** in `ALLOWED_HOSTS`: every name and address players type to reach
  it (and `localhost` if you open it on the server itself). Other names are refused, which stops
  a web page from reaching the server through a name of its own (DNS rebinding).
- **Run under its own account**, not an administrator's: a plain local user (Windows) or the
  `sushi` user (Linux), allowed to write only to `apps/server/prisma/`, `apps/server/backups/`
  and `logs/`. The database and its backups hold password hashes; on Windows, let only that
  account and the administrators read those folders, for example:

  ```powershell
  icacls C:\sushi-racer\apps\server\backups /inheritance:r /grant:r "Administrators:(OI)(CI)F" "SYSTEM:(OI)(CI)F" "sushi:(OI)(CI)M"
  ```

  On Linux, macOS and Docker, backups are written readable by the server's account only.

- **Check each release** before it enters the network: compare the `.sha256` file next to the
  zip with `Get-FileHash <zip> -Algorithm SHA256`, and run `npm run audit:deps` on the build
  machine before packaging.
- **Watch the log** for `"security":true` lines (failed sign-ins, rate limits, refused origins
  and admin pages). Every control-room change is also logged (`"audit":true`).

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
     Under **General → Change User or Group**, pick a plain local account made for the server
     (see [Security on the LAN](#security-on-the-lan)), not an administrator.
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
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=/opt/sushi-racer/apps/server/prisma /opt/sushi-racer/apps/server/backups /opt/sushi-racer/logs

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

Download it from the [latest release](https://github.com/EyalKeysar/sushi-racer/releases/latest), or
build it yourself. On a Windows 64-bit machine with the packages installed (stop the dev server first):

```powershell
npm run package:offline
```

This writes `release\sushi-racer-offline-win-x64.zip`. It contains Node.js, the built app and
`.bat` files to start the server, back up, reset a password and make an administrator. Copy it
to the offline computer, extract it and follow `README-OFFLINE.txt`. To check a build, extract
the zip into an empty folder and run
`node scripts\package-offline\verify.mjs <folder>\sushi-racer .`

### Docker

Works with Docker Engine on Linux, Docker Desktop on Windows and macOS, and most NAS systems that run
Docker. You need Docker with Compose v2 (the `docker compose` command).

1. From the [latest release](https://github.com/EyalKeysar/sushi-racer/releases/latest), download
   `docker-compose.yml` and the image for the server's processor into one folder:
   - `sushi-racer-docker-amd64.tar.gz` for Intel and AMD (most PCs, servers and NAS boxes)
   - `sushi-racer-docker-arm64.tar.gz` for ARM (64-bit Raspberry Pi, Apple silicon)
2. In that folder, load the image (use the name you downloaded):

   ```bash
   docker load -i sushi-racer-docker-amd64.tar.gz
   ```

3. Start it:

   ```bash
   docker compose up -d --no-build
   ```

4. Open `http://<server-ip>:3000`. `docker compose ps` shows `healthy` once it is ready.

The server needs no internet for this: copy the two files over on a USB stick. It starts again by
itself after a reboot, as long as Docker does.

**Settings.** Create a file named `.env` next to `docker-compose.yml` and run step 3 again:

```ini
ALLOWED_HOSTS=192.168.1.20,localhost
SUSHI_PORT=3000
```

`SUSHI_PORT` is the port players use. `ALLOWED_HOSTS`, `ALLOWED_ORIGINS`, `ADMIN_ALLOWED_IPS`,
`COOKIE_SECURE`, `TRUST_PROXY` and `LOG_LEVEL` mean the same as in
[Settings](#settings-appsserverenv). With Docker Desktop, and some other setups, every player seems to
come from one address. `ADMIN_ALLOWED_IPS` then cannot tell computers apart, so leave it empty, and
sign-in limits count everyone together. If more than 120 new guests join within 10 minutes, raise
`SR_NEW_GUESTS_PER_10_MIN`.

**Everyday commands**

| To                    | Run                                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------------------- |
| Read the log          | `docker compose logs -f`                                                                              |
| Stop                  | `docker compose stop`                                                                                 |
| Start again           | `docker compose up -d --no-build`                                                                     |
| Make an administrator | `docker compose exec -u node sushi-racer npm run admin:promote -w @sushi/server -- <username>`        |
| Reset a password      | `docker compose exec -u node sushi-racer npm run admin:reset-password -w @sushi/server -- <username>` |

**Upgrade.** [Back up](#back-up-and-restore), load the new image (step 2), then run step 3. Accounts and
results are in the `sushi-data` volume and backups in `sushi-backups`; both survive upgrades. Never add
`-v` to `docker compose down`: it deletes them.

**Build the image yourself** (needs internet), from this repository:

```bash
docker compose up -d --build
```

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

Reload the page: **Admin** and **Studio** are in the menu under your name.

### Control room

| Tab       | What you can do                                                              |
| --------- | ---------------------------------------------------------------------------- |
| Live      | Watch the races in progress, remove a racer or end a race                    |
| Broadcast | Show a message to everyone for up to two hours                               |
| Players   | Search accounts; reset a password, sign out, rename or delete                |
| Passages  | Switch any passage on or off                                                 |
| Themes    | Delete themes that players shared                                            |
| Settings  | Allow sign-ups and emotes; let only administrators or all accounts publish   |
| Server    | Version, uptime, database size, **Back up now** and the log of admin actions |

### Passage studio

Paste text or choose a `.txt` file (up to 5 MB; Project Gutenberg headers and footers are
removed). The studio cuts it into passages and rates each from 1 to 5; you can edit, merge or
remove them before publishing. Published passages can be raced at once. Only import text you have
the right to use. The control room's **Settings** tab decides whether accounts other than
administrators may use the studio.

### Reset a password

There is no email, so an administrator resets passwords, in the control room or on the server.
This also signs the user out everywhere.

```powershell
npm run admin:reset-password -w @sushi/server -- <username>   # asks for the new password
```

Passwords are 8–72 characters and not one of the most common ones. The password is typed without
being shown and never lands in your shell history; still ask the user to treat it as temporary.

### Back up and restore

Safe while the server is running (the control room's **Back up now** does the same):

```powershell
npm run db:backup -w @sushi/server
```

The copy appears in `apps/server/backups/sushi-YYYYMMDD-HHmmss.db`. To restore: stop the server,
replace `apps/server/prisma/sushi.db` with the backup, delete any `sushi.db-wal` and
`sushi.db-shm` next to it, and start the server again.

In Docker, make a backup and copy all of them to the current folder:

```bash
docker compose exec -u node sushi-racer npm run db:backup -w @sushi/server
docker compose cp sushi-racer:/app/apps/server/backups ./backups
```

To restore one in Docker, put its file name in the second command:

```bash
docker compose stop
docker compose run --rm --no-deps --entrypoint sh sushi-racer -c "cd apps/server && rm -f prisma/data/sushi.db-wal prisma/data/sushi.db-shm && cp backups/sushi-YYYYMMDD-HHmmss.db prisma/data/sushi.db"
docker compose up -d --no-build
```

### Add or retire built-in passages

Edit `apps/server/prisma/passages.json` (code snippets are in `snippets.json` next to it). Each
entry needs a unique `id`, `title`, `author`, `year` and `text`. Prose must be plain printable
ASCII (straight quotes, no line breaks or double spaces), 20–450 characters. Use only
public-domain or your own text. To retire a passage, add `"active": false` rather than deleting it
(old results refer to it). Then:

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
| Windows zip: the start window shows the address but the page does not load     | Antivirus may be holding the new program. Check its notifications, then start again  |

Races, raids and other games in progress are held in memory: restarting the server cancels them.
Saved results, accounts, passages and themes are kept in the database. One server comfortably
handles a few hundred racers at once.
