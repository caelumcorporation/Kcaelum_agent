-- 0057_isak_extra_skinfolds.sql
-- Bloque 5 — Antropometría 11+ pliegues (ISAK 3) (Almendra LATAM).
--
-- Persiste los 3 pliegues que faltaban del protocolo ISAK 3, que hasta ahora
-- se mostraban como inputs visuales sin viajar al servidor:
--   axilar_medial_skinfold_mm  — pliegue axilar medio
--   muslo_medial_skinfold_mm   — pliegue muslo medial
--   torax_skinfold_mm          — pliegue torácico / pectoral
--
-- Estos pliegues alimentan, además del ISAK 3 completo, la fórmula
-- Jackson-Pollock de 7 pliegues (axilar medio, muslo y tórax/pectoral).
--
-- Aditiva e idempotente.

alter table public.measurements
  add column if not exists axilar_medial_skinfold_mm numeric(4,1),
  add column if not exists muslo_medial_skinfold_mm numeric(4,1),
  add column if not exists torax_skinfold_mm numeric(4,1);
