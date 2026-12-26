SUSHI RACER - offline package for Windows (64-bit)
===================================================

Needs: Windows 10 / Windows Server 2016 or newer, 64-bit Intel or AMD.
Nothing to install. No internet connection is used. Node.js is included.

START
-----
1. Check the zip before copying it into the network. In PowerShell, next to the zip:
     Get-FileHash sushi-racer-offline-win-x64.zip -Algorithm SHA256
   The hash must match the one in sushi-racer-offline-win-x64.zip.sha256.
2. Copy the zip to the server computer and extract it, for example to C:\sushi-racer
   (right-click > Extract All). Do not run it from inside the zip.
3. Double-click start-server.bat
4. Open http://localhost:3000 in a browser on that computer.
   The window also lists the address other computers on the network should use.
5. Keep the window open. Press Ctrl+C or close the window to stop the server.

The first start creates an empty database. There are no accounts until players sign up.

ADMINISTRATOR
-------------
An administrator gets the control room (live races, broadcasts, players, settings,
backups) and the passage studio (add your own texts). To make one:
1. Sign up in the app.
2. Double-click admin-promote.bat and type that username. The server may keep running.
3. Reload the page: "Admin" and "Studio" are in the menu under your name.

LET OTHER COMPUTERS CONNECT
---------------------------
Windows may ask whether to allow Node.js through the firewall: allow it on your network.
If other computers still cannot connect, open PowerShell as Administrator and run:

  New-NetFirewallRule -DisplayName "Sushi Racer" -Direction Inbound -Protocol TCP -LocalPort 3000 -RemoteAddress LocalSubnet -Action Allow

"-RemoteAddress LocalSubnet" lets in only computers on the server's own network.
All computers need to be on the same local network. A switch or Wi-Fi router without
an internet connection is enough.

SETTINGS
--------
Edit apps\server\.env with Notepad, then restart the server.
  PORT=3000              change if another program uses port 3000
  HOST=0.0.0.0           listen on every network card; put this computer's LAN address
                         (for example 192.168.1.20) to listen on that network only
  ADMIN_ALLOWED_IPS=     computers that may open the control room, for example
                         127.0.0.1,::1,192.168.1.0/24   (empty = any computer)
  ALLOWED_ORIGINS=       leave empty; only for pages served from another address
  ALLOWED_HOSTS=         recommended: every name and address players type to reach the
                         server, for example 192.168.1.20,sushi.lan,localhost
                         Any other name is refused (empty = any name)
  COOKIE_SECURE=false    keep false unless you serve the site over HTTPS

YOUR DATA
---------
Everything (accounts, results, leaderboard) is in
  apps\server\prisma\sushi.db   (plus sushi.db-wal and sushi.db-shm)

backup.bat           writes a copy to apps\server\backups (safe while the server runs)
reset-password.bat   sets a new password for a player and signs them out
                     (the password is typed without being shown)
admin-promote.bat    makes a player an administrator

To restore a backup: stop the server, delete sushi.db-wal and sushi.db-shm if present,
and copy the backup file over apps\server\prisma\sushi.db

KEEP IT SAFE
------------
- Run the server under a plain Windows account made for it, not an administrator.
- The database and the backups hold (hashed) passwords. Let only that account and the
  administrators read apps\server\prisma, apps\server\backups and logs. For example, in
  PowerShell as Administrator, for an account named "sushi":
    icacls C:\sushi-racer\apps\server\backups /inheritance:r /grant:r "Administrators:(OI)(CI)F" "SYSTEM:(OI)(CI)F" "sushi:(OI)(CI)M"
- Administrators type their password again before control-room changes (every 15
  minutes), and an administrator left idle for 8 hours is signed out.
- The log (logs folder) marks failed sign-ins, blocked requests and refused admin pages
  with "security":true, and every control-room change with "audit":true.

UPGRADING
---------
Stop the old server. Extract the new package to a new folder, copy sushi.db (and
sushi.db-wal and sushi.db-shm if present) from the old apps\server\prisma folder into
the new one, copy your .env if you changed it, then start. Database changes are
applied automatically at start.
