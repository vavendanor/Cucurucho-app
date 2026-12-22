#!/usr/bin/env bash
# Prueba el esquema en un Postgres local (usa PGHOST, PGPORT y PGUSER del entorno).
set -euo pipefail
cd "$(dirname "$0")"
dropdb --if-exists prueba_tareas; createdb prueba_tareas
psql -d prueba_tareas -v ON_ERROR_STOP=1 -q -f entorno_local.sql -f ../migrations/20261222184418_base.sql
psql -d prueba_tareas -At -f prueba.sql 2>&1 | grep -E 'ok  |FALLA|ERROR|TODO OK' | sed 's/.*NOTICE:  //'
