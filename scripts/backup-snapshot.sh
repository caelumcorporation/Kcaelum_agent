#!/usr/bin/env bash
# ============================================================================
# backup-snapshot.sh — snapshot manual de la base Postgres de Supabase.
#
# Uso:
#   DATABASE_URL="postgresql://postgres:[PASS]@db.[REF].supabase.co:5432/postgres" \
#     ./scripts/backup-snapshot.sh
#
# Requisitos: pg_dump (viene con postgresql-client), gzip.
# Genera: ./backups/<timestamp>.sql.gz
#
# NO se corre automáticamente. Es para snapshots manuales / pre-migración.
# ============================================================================
set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: define DATABASE_URL (Supabase → Project Settings → Database → Connection string)." >&2
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${ROOT_DIR}/backups"
mkdir -p "${OUT_DIR}"

TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
OUT_FILE="${OUT_DIR}/${TIMESTAMP}.sql.gz"

echo "→ Volcando base a ${OUT_FILE} …"

# --no-owner / --no-privileges: el dump se puede restaurar en otro proyecto.
# Excluimos el schema de extensiones gestionado por Supabase para evitar ruido.
pg_dump "${DATABASE_URL}" \
  --no-owner \
  --no-privileges \
  --clean \
  --if-exists \
  --quote-all-identifiers \
  | gzip > "${OUT_FILE}"

SIZE="$(du -h "${OUT_FILE}" | cut -f1)"
echo "✓ Snapshot listo: ${OUT_FILE} (${SIZE})"
echo "  Súbelo a tu almacenamiento externo (ver docs/backups.md)."
