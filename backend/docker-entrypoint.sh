#!/bin/sh
set -e

if [ "${RUN_MIGRATIONS:-1}" = "1" ]; then
    echo "[entrypoint] Running database migrations..."
    python manage.py migrate --noinput
    echo "[entrypoint] Migrations complete."
else
    echo "[entrypoint] RUN_MIGRATIONS is not 1, skipping migrations."
fi


echo "[entrypoint] Starting: $*"
exec "$@"
