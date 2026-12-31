#!/usr/bin/env bash
# Respalda los DATOS de la base en un archivo cifrado. El esquema no se incluye: está en supabase/migrations.
# Los datos nunca tocan el disco sin cifrar.
#
# Uso: DB_URL=postgresql://... AGE_LLAVE_PUBLICA=age1... supabase/scripts/respaldar.sh salida.sql.gz.age
# Requiere docker (para usar pg_dump 17) y age.
set -euo pipefail

salida="${1:?Indique el archivo de salida}"
: "${DB_URL:?Falta DB_URL}" "${AGE_LLAVE_PUBLICA:?Falta AGE_LLAVE_PUBLICA}"
export DB_URL

en_postgres() { docker run --rm -i --network "${RED_DOCKER:-host}" -e DB_URL postgres:17-alpine@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325 sh -c "$1"; }

parcial="$salida.parcial"
trap 'rm -f "$parcial"' EXIT

version="$(en_postgres 'psql "$DB_URL" -XAtq -v ON_ERROR_STOP=1 -c "select max(version) from supabase_migrations.schema_migrations"')"
[ -n "$version" ] || { echo 'La base no tiene migraciones aplicadas.' >&2; exit 1; }

# La primera línea dice con qué migración se hizo; restaurar.sh la compara.
{
  echo "-- migracion: $version"
  en_postgres 'pg_dump "$DB_URL" --data-only --no-owner -t "public.*" -t "interno.*" -t auth.users -t auth.identities'
} | gzip | age -r "$AGE_LLAVE_PUBLICA" > "$parcial"

mv "$parcial" "$salida"
echo "Respaldo cifrado listo ($(wc -c < "$salida" | tr -d ' ') bytes, migración $version)."
