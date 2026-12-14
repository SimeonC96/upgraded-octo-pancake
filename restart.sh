#!/usr/bin/env bash
# Rebuilds the client and restarts the server on :4323, leaving it running in the background.
# PUBLIC_URL=http://<address>:4323 ./restart.sh makes QR codes point there instead of the LAN address.
# DEV=1 ./restart.sh allows /dev: a match against bot teams where every mini game can be played.
set -euo pipefail
cd "$(dirname "$0")"
npm run build --silent
pid=$(ss -ltnpH 'sport = :4323' | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2 || true)
if [ -n "$pid" ]; then
  kill "$pid"
  sleep 0.5
fi
DEV=${DEV:-0} HOST=0.0.0.0 PORT=4323 nohup node --disable-warning=ExperimentalWarning src/server/index.ts > server.log 2>&1 &
sleep 1
tail -1 server.log
