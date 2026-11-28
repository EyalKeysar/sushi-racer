#!/bin/sh
set -e
npm run db:deploy
exec npm start
