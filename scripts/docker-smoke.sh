#!/usr/bin/env bash
# Runs the built image (sushi-racer:latest) the way an operator would and checks that it works:
#   docker compose build && bash scripts/docker-smoke.sh
# Uses its own project name, port and volumes, and removes them at the end.
set -euo pipefail
cd "$(dirname "$0")/.."
export COMPOSE_PROJECT_NAME=sushi-smoke SUSHI_PORT=3055 ALLOWED_HOSTS=sushi.lan,localhost
base="http://localhost:$SUSHI_PORT"
password="Smoke-$RANDOM-$RANDOM-Test"

cleanup() {
  code=$?
  if [ "$code" != 0 ]; then docker compose logs --tail 80 || true; fi
  docker rm -f sushi-smoke-offline >/dev/null 2>&1 || true
  docker compose down -v >/dev/null 2>&1 || true
  exit "$code"
}
trap cleanup EXIT
pass() { echo "PASS  $1"; }
fail() { echo "FAIL  $1"; exit 1; }
expect() { [ "$2" = "$3" ] && pass "$1" || fail "$1 (expected $3, got $2)"; }

healthy() { # <container id>
  for _ in $(seq 60); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' "$1")" = healthy ] && return 0
    sleep 2
  done
  return 1
}
up() {
  docker compose up -d --no-build "$@"
  healthy "$(docker compose ps -q sushi-racer)" || fail "$label"
  pass "$label"
}
status() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
signup() {
  status -H 'Content-Type: application/json' \
    -d "{\"username\":\"$1\",\"password\":\"$password\"}" "$base/api/auth/signup"
}
in_server() { docker compose exec -T -u node sushi-racer "$@"; }

label='starts and turns healthy with ALLOWED_HOSTS set' up
expect 'serves the web app' "$(status "$base/")" 200
expect 'refuses an unlisted host name' "$(status -H 'Host: evil.example' "$base/")" 421
owner=$(docker compose exec -T sushi-racer sh -c \
  'for p in /proc/[0-9]*; do if tr "\0" " " <"$p/cmdline" | grep -q "^node dist/index.js"; then stat -c %U "$p"; fi; done')
expect 'the server does not run as root' "$owner" node

expect 'sign up' "$(signup smoke_before)" 201
in_server npm run admin:promote -w @sushi/server -- smoke_before | grep -q 'admin' &&
  pass 'makes an administrator'
in_server npm run db:backup -w @sushi/server | grep -q 'Backup written' && pass 'backs up'
backup=$(in_server sh -c 'ls -t apps/server/backups | grep -v auto | head -1')

label='a replaced container starts' up --force-recreate
expect 'accounts survive a new container' "$(status "$base/api/users/smoke_before")" 200
in_server test -f "apps/server/backups/$backup" && pass 'backups survive a new container'

expect 'sign up after the backup' "$(signup smoke_after)" 201
id=$(docker compose ps -q sushi-racer)
started=$SECONDS
docker compose stop
[ $((SECONDS - started)) -lt 25 ] || fail 'stops in time'
expect 'stops cleanly' "$(docker inspect -f '{{.State.ExitCode}}' "$id")" 0

docker compose run --rm --no-deps --entrypoint sh sushi-racer -c \
  "cd apps/server && rm -f prisma/data/sushi.db-wal prisma/data/sushi.db-shm && cp backups/$backup prisma/data/sushi.db"
label='starts after restoring a backup' up
expect 'the restored account is there' "$(status "$base/api/users/smoke_before")" 200
expect 'the later account is gone' "$(status "$base/api/users/smoke_after")" 404

docker run -d --name sushi-smoke-offline --network none sushi-racer:latest >/dev/null
healthy sushi-smoke-offline || { docker logs sushi-smoke-offline; fail 'runs without any network'; }
pass 'runs without any network'
echo "Image size: $(docker image inspect -f '{{.Size}}' sushi-racer:latest | awk '{printf "%.0f MB", $1/1e6}')"
echo 'All checks passed'
