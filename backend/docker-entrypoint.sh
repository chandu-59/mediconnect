#!/bin/sh
set -e

if [ "${RUN_MIGRATIONS:-1}" = "1" ]; then
    echo "[entrypoint] Running database migrations..."
    python manage.py migrate --noinput
    echo "[entrypoint] Migrations complete."
else
    echo "[entrypoint] RUN_MIGRATIONS is not 1, skipping migrations."
fi

if [ "${CREATE_SUPERUSER:-0}" = "1" ]; then
    : "${DJANGO_SUPERUSER_PHONE:?DJANGO_SUPERUSER_PHONE must be set when CREATE_SUPERUSER=1}"
    : "${DJANGO_SUPERUSER_PASSWORD:?DJANGO_SUPERUSER_PASSWORD must be set when CREATE_SUPERUSER=1}"
    echo "[entrypoint] Ensuring superuser exists..."
    python manage.py shell -c "
import os
from patients.models import User
phone = os.environ['DJANGO_SUPERUSER_PHONE']
if User.objects.filter(phone=phone).exists():
    print('[entrypoint] Superuser already exists, skipping.')
else:
    User.objects.create_superuser(phone=phone, password=os.environ['DJANGO_SUPERUSER_PASSWORD'], role='admin')
    print('[entrypoint] Superuser created.')
"
fi

echo "[entrypoint] Starting: $*"
exec "$@"
