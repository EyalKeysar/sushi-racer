#!/bin/sh
set -e
# R24 – started as root only to give the data folders to the node user, then runs as node
if [ "$(id -u)" = "0" ]; then
  mkdir -p apps/server/prisma/data apps/server/backups
  chown -R node:node apps/server/prisma/data apps/server/backups
  exec env HOME=/home/node setpriv --reuid=node --regid=node --init-groups "$0" "$@"
fi
npm run db:deploy
exec npm start
