#!/bin/sh
set -eu

if [ "${AUTO_MIGRATE:-true}" != "false" ]; then
  node /app/scripts/run-migrations-locked.cjs
fi

exec node /app/dist/server.js
