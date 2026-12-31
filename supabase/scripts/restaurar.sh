#!/usr/bin/env bash
# Restaura un respaldo en un proyecto NUEVO que ya tenga aplicadas las mismas migraciones.
# Se niega a continuar si la base ya tiene cuentas. Todo ocurre en una transacción: o entra completo o no entra nada.
#
# Uso: DB_URL=postgresql://... supabase/scripts/restaurar.sh respaldo.sql.gz.age llave-privada.txt
# Requiere docker y age.
set -euo pipefail

respaldo="${1:?Indique el archivo de respaldo}"
llave="${2:?Indique el archivo con la llave privada de age}"
: "${DB_URL:?Falta DB_URL}"
export DB_URL

en_postgres() { docker run --rm -i --network "${RED_DOCKER:-host}" -e DB_URL postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325 sh -c "$1"; }
abrir() { age -d -i "$llave" "$respaldo" | gunzip; }

# Primero se revisa el archivo completo: uno dañado no debe llegar a la base.
version="$(abrir | sed -n '1s/^-- migracion: //p')"
[ -n "$version" ] || { echo 'El archivo no es un respaldo de Tulipán.' >&2; exit 1; }

actual="$(en_postgres 'psql "$DB_URL" -XAtq -v ON_ERROR_STOP=1 -c "select max(version) from supabase_migrations.schema_migrations"')"
if [ "$version" != "$actual" ]; then
  echo "El respaldo es de la migración $version y la base está en la $actual. Aplique las mismas migraciones y repita." >&2
  exit 1
fi
cuentas="$(en_postgres 'psql "$DB_URL" -XAtq -v ON_ERROR_STOP=1 -c "select count(*) from auth.users"')"
if [ "$cuentas" != 0 ]; then
  echo "La base ya tiene $cuentas cuentas. Restaure solo en un proyecto nuevo." >&2
  exit 1
fi

{
  # Sin disparadores: así se conservan las fechas, la autoría y la bitácora tal como estaban.
  echo "set session_replication_role = replica;"
  # Quita los datos iniciales de las migraciones, que también vienen en el respaldo.
  cat <<'SQL'
do $$ begin
  execute (select 'truncate ' || string_agg(format('%I.%I', schemaname, tablename), ', ')
             from pg_tables where schemaname in ('public', 'interno'));
end $$;
SQL
  abrir
} | en_postgres 'psql "$DB_URL" -Xq --single-transaction -v ON_ERROR_STOP=1' > /dev/null
echo 'Restauración completa.'
