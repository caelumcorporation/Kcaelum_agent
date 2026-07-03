# Backups de la base de datos

La fuente de verdad es Postgres en Supabase. Esta guía cubre **dos capas** de
respaldo: los backups automáticos gestionados por Supabase y un snapshot manual
con `pg_dump` que controlas tú.

---

## 1. Daily backups en Supabase (recomendado)

Supabase ofrece backups automáticos según el plan:

- **Plan Pro y superiores**: daily backups con retención (7 días por defecto;
  configurable / PITR como add-on).
- **Plan Free**: **no** hay backups automáticos garantizados — depende del
  snapshot manual de abajo.

Para activarlos/verificarlos:

1. Supabase Dashboard → **Project Settings → Database → Backups**.
2. Confirmar que "Scheduled backups" está activo y revisar la retención.
3. (Opcional, recomendado en producción) Activar **Point-in-Time Recovery
   (PITR)** para poder restaurar a cualquier minuto.

> Si el proyecto está en plan Free, agenda el snapshot manual (sección 2) como
> mínimo antes de cada migración y semanalmente.

---

## 2. Snapshot manual con `pg_dump`

Script: `scripts/backup-snapshot.sh`. Usa la `DATABASE_URL` (connection string
del pooler/directo) y guarda un `.sql.gz` en `./backups/`.

```bash
# Connection string: Supabase → Project Settings → Database → Connection string
# (usa el puerto 5432 directo, no el pooler 6543, para pg_dump)
export DATABASE_URL="postgresql://postgres:[PASS]@db.[REF].supabase.co:5432/postgres"

./scripts/backup-snapshot.sh
# → ./backups/20260621-120000.sql.gz
```

Requisitos: `pg_dump` (instala `postgresql-client`), `gzip`.

> `./backups/` está en `.gitignore` — **nunca** commitees dumps (contienen
> datos de pacientes).

---

## 3. Subir el snapshot a almacenamiento externo

Al inicio (manual). Elige uno:

**Google Drive** (rápido):
```bash
# con rclone configurado (remote llamado "gdrive")
rclone copy ./backups/20260621-120000.sql.gz gdrive:kcaelum-backups/
```

**S3 / R2** (producción):
```bash
aws s3 cp ./backups/20260621-120000.sql.gz s3://kcaelum-backups/ \
  --storage-class STANDARD_IA
```

Recomendación: retención de 30 días y cifrado en reposo (SSE-S3 / SSE-KMS).

---

## 4. Restauración

Para aplicar un snapshot a un proyecto (el mismo u otro de recuperación):

```bash
gunzip -c ./backups/20260621-120000.sql.gz \
  | psql "postgresql://postgres:[PASS]@db.[REF].supabase.co:5432/postgres"
```

El dump se genera con `--clean --if-exists`, así que recrea objetos sin chocar.

**Antes de restaurar en un proyecto con datos**:
1. Toma un snapshot fresco del estado actual (por si acaso).
2. Avisa que habrá downtime.
3. Restaura en un proyecto de staging primero para validar.
4. Tras restaurar, re-aplica las migraciones que falten y corre el
   health-check (`docs/health-check.md`) para verificar counts.

---

## 5. Checklist operativo

- [ ] Backups automáticos verificados en Supabase (o snapshot manual agendado).
- [ ] Snapshot manual **antes de cada migración** de producción.
- [ ] Copia off-site (Drive/S3) al menos semanal.
- [ ] Restauración probada en staging al menos una vez por trimestre.
