-- ============================================
-- 0022 — Seed Tabla Peruana de Composicion de Alimentos (INS / CENAN)
--
-- TODO (Bruno): importar el dataset COMPLETO (~928 alimentos) de la Tabla
-- Peruana de Composicion de Alimentos del INS. Fuentes del dump:
--   - INS repositorio:  https://repositorio.ins.gob.pe/handle/INS/214
--   - Mirror data.world: buscar "tabla peruana composicion alimentos"
-- Correr un script de import que inserte con source='peruana' y
-- visibility='kcaelum_official'. Esta migracion deja solo un set
-- REPRESENTATIVO (~20 alimentos) para que la feature funcione end-to-end.
--
-- Decision documentada: el catalogo publico es unico por (name) via el indice
-- parcial uq_foods_public_name (creado en 0003). No se puede tener dos foods
-- publicos con el mismo nombre aunque difieran en source. Por eso usamos
-- `on conflict (name) where professional_id is null do nothing`: los nombres
-- ya presentes (de 0003/0005) se respetan; los nuevos entran como 'peruana'.
--
-- Valores por 100 g, aproximados a la tabla INS. Idempotente.
-- ============================================

insert into public.foods
  (name, category, region, is_typical_peruvian,
   calories_per_100g, protein_g, carbs_g, fat_g, fiber_g,
   source, visibility, external_source_url)
values
  -- Frutas amazonicas y andinas
  ('Aguaymanto', 'frutas', 'PE', true, 49, 1.9, 11.2, 0.7, 4.9,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Tumbo serrano', 'frutas', 'PE', true, 48, 0.9, 11.2, 0.2, 3.3,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Aguaje', 'frutas', 'PE', true, 283, 1.9, 25.0, 21.0, 10.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Camu camu', 'frutas', 'PE', true, 17, 0.5, 4.0, 0.1, 0.4,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Maiz morado', 'cereales', 'PE', true, 357, 7.3, 76.2, 3.4, 1.8,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),

  -- Semillas y oleaginosas
  ('Sacha inchi (semilla tostada)', 'grasas', 'PE', true, 562, 27.0, 11.0, 49.0, 6.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Palta fuerte', 'grasas', 'PE', false, 167, 1.7, 5.9, 15.4, 5.8,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),

  -- Legumbres regionales
  ('Frijol panamito cocido', 'legumbres', 'PE', true, 137, 9.0, 24.5, 0.6, 7.8,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Pallar cocido', 'legumbres', 'PE', true, 115, 7.8, 20.9, 0.4, 7.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),

  -- Pescados y mariscos
  ('Bonito fresco', 'pescados', 'PE', true, 168, 23.0, 0.0, 8.0, 0.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Anchoveta', 'pescados', 'PE', true, 185, 19.0, 0.0, 12.0, 0.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Trucha fresca', 'pescados', 'PE', false, 119, 19.5, 0.0, 4.3, 0.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Pota (calamar gigante)', 'pescados', 'PE', true, 80, 16.4, 1.2, 1.0, 0.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),

  -- Carnes y derivados andinos
  ('Cuy (carne)', 'carnes', 'PE', true, 96, 19.0, 0.0, 1.6, 0.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Charqui de res', 'carnes', 'PE', true, 360, 60.0, 0.0, 12.0, 0.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Sangrecita de pollo cocida', 'carnes', 'PE', true, 120, 21.0, 1.0, 3.5, 0.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),

  -- Tuberculos y derivados
  ('Tocosh de papa', 'tuberculos_andinos', 'PE', true, 78, 1.9, 17.0, 0.1, 1.6,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Chuno negro', 'tuberculos_andinos', 'PE', true, 333, 4.0, 78.0, 0.5, 2.5,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),

  -- Algas y otros
  ('Cushuro', 'otros', 'PE', true, 28, 6.0, 1.0, 0.1, 0.0,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214'),
  ('Yacon', 'tuberculos_andinos', 'PE', true, 54, 0.3, 12.5, 0.3, 3.2,
   'peruana', 'kcaelum_official', 'https://repositorio.ins.gob.pe/handle/INS/214')
on conflict (name) where professional_id is null do nothing;
