-- ============================================
-- 0003 — Catálogo inicial de alimentos peruanos
--
-- Inserta ~60 alimentos públicos (professional_id = NULL) cubriendo
-- las categorías clave para nutrición peruana. Valores aproximados
-- por 100 g (referencia: CENAN / USDA — ajustar después si se quiere
-- precisión clínica).
--
-- Idempotente vía índice único parcial sobre el nombre del alimento
-- cuando es del catálogo público.
-- ============================================

create unique index if not exists uq_foods_public_name
  on public.foods (name)
  where professional_id is null;

insert into public.foods
  (name, category, region, is_typical_peruvian,
   calories_per_100g, protein_g, carbs_g, fat_g, fiber_g)
values
  -- Tubérculos andinos
  ('Papa amarilla', 'tuberculos_andinos', 'PE', true, 86, 1.5, 19.7, 0.1, 1.5),
  ('Papa blanca', 'tuberculos_andinos', 'PE', false, 77, 2.0, 17.0, 0.1, 2.0),
  ('Papa nativa', 'tuberculos_andinos', 'PE', true, 82, 1.7, 18.5, 0.1, 1.8),
  ('Camote', 'tuberculos_andinos', 'PE', false, 86, 1.6, 20.0, 0.1, 3.0),
  ('Yuca', 'tuberculos_andinos', 'PE', false, 160, 1.4, 38.0, 0.3, 1.8),
  ('Oca', 'tuberculos_andinos', 'PE', true, 61, 1.0, 13.3, 0.2, 1.4),
  ('Olluco', 'tuberculos_andinos', 'PE', true, 62, 1.1, 14.3, 0.2, 1.2),
  ('Mashua', 'tuberculos_andinos', 'PE', true, 50, 1.5, 9.8, 0.7, 0.9),

  -- Cereales andinos
  ('Quinua', 'cereales_andinos', 'PE', true, 368, 14.1, 64.2, 6.1, 7.0),
  ('Kiwicha', 'cereales_andinos', 'PE', true, 374, 13.6, 66.2, 6.5, 9.3),
  ('Cañihua', 'cereales_andinos', 'PE', true, 344, 14.0, 60.0, 5.5, 6.1),
  ('Maca seca', 'cereales_andinos', 'PE', true, 325, 14.0, 60.0, 2.2, 8.5),

  -- Cereales
  ('Arroz blanco cocido', 'cereales', 'PE', false, 130, 2.7, 28.0, 0.3, 0.4),
  ('Arroz integral cocido', 'cereales', 'PE', false, 123, 2.7, 25.6, 1.0, 1.6),
  ('Avena en hojuelas', 'cereales', 'PE', false, 389, 16.9, 66.3, 6.9, 10.6),
  ('Fideos cocidos', 'cereales', 'PE', false, 158, 5.8, 30.9, 0.9, 1.8),
  ('Pan francés', 'cereales', 'PE', false, 274, 9.0, 53.0, 1.7, 2.4),
  ('Pan integral', 'cereales', 'PE', false, 247, 13.0, 41.0, 3.4, 6.8),
  ('Choclo (maíz fresco)', 'cereales', 'PE', true, 86, 3.2, 19.0, 1.2, 2.7),

  -- Legumbres
  ('Frijol canario cocido', 'legumbres', 'PE', true, 127, 8.7, 23.0, 0.5, 7.4),
  ('Frijol negro cocido', 'legumbres', 'PE', false, 132, 8.9, 23.7, 0.5, 8.7),
  ('Lentejas cocidas', 'legumbres', 'PE', false, 116, 9.0, 20.0, 0.4, 7.9),
  ('Tarwi cocido', 'legumbres', 'PE', true, 119, 17.3, 9.6, 2.9, 5.6),
  ('Garbanzo cocido', 'legumbres', 'PE', false, 164, 8.9, 27.4, 2.6, 7.6),

  -- Frutas
  ('Plátano de la isla', 'frutas', 'PE', true, 89, 1.1, 22.8, 0.3, 2.6),
  ('Manzana', 'frutas', 'PE', false, 52, 0.3, 13.8, 0.2, 2.4),
  ('Mango', 'frutas', 'PE', false, 60, 0.8, 15.0, 0.4, 1.6),
  ('Papaya', 'frutas', 'PE', false, 43, 0.5, 10.8, 0.3, 1.7),
  ('Lúcuma', 'frutas', 'PE', true, 99, 1.5, 25.0, 0.5, 2.5),
  ('Chirimoya', 'frutas', 'PE', true, 75, 1.6, 17.7, 0.7, 3.0),
  ('Granadilla', 'frutas', 'PE', true, 97, 2.2, 23.0, 0.7, 10.4),
  ('Maracuyá', 'frutas', 'PE', true, 97, 2.2, 23.4, 0.7, 10.4),
  ('Palta (aguacate)', 'frutas', 'PE', true, 160, 2.0, 8.5, 14.7, 6.7),
  ('Sandía', 'frutas', 'PE', false, 30, 0.6, 7.6, 0.2, 0.4),
  ('Piña', 'frutas', 'PE', false, 50, 0.5, 13.0, 0.1, 1.4),
  ('Fresa', 'frutas', 'PE', false, 32, 0.7, 7.7, 0.3, 2.0),

  -- Verduras
  ('Tomate', 'verduras', 'PE', false, 18, 0.9, 3.9, 0.2, 1.2),
  ('Cebolla', 'verduras', 'PE', false, 40, 1.1, 9.3, 0.1, 1.7),
  ('Lechuga', 'verduras', 'PE', false, 15, 1.4, 2.9, 0.1, 1.3),
  ('Espinaca', 'verduras', 'PE', false, 23, 2.9, 3.6, 0.4, 2.2),
  ('Brócoli', 'verduras', 'PE', false, 34, 2.8, 6.6, 0.4, 2.6),
  ('Zanahoria', 'verduras', 'PE', false, 41, 0.9, 9.6, 0.2, 2.8),
  ('Zapallo', 'verduras', 'PE', false, 26, 1.0, 6.5, 0.1, 0.5),
  ('Ají amarillo', 'verduras', 'PE', true, 39, 1.9, 8.8, 0.4, 1.5),
  ('Rocoto', 'verduras', 'PE', true, 50, 1.4, 11.0, 0.5, 1.5),
  ('Beterraga', 'verduras', 'PE', false, 43, 1.6, 9.6, 0.2, 2.8),

  -- Carnes
  ('Pechuga de pollo', 'carnes', 'PE', false, 165, 31.0, 0.0, 3.6, 0.0),
  ('Muslo de pollo (sin piel)', 'carnes', 'PE', false, 209, 26.0, 0.0, 11.0, 0.0),
  ('Carne de res (lomo)', 'carnes', 'PE', false, 217, 26.0, 0.0, 12.0, 0.0),
  ('Cerdo (pierna)', 'carnes', 'PE', false, 242, 27.0, 0.0, 14.0, 0.0),
  ('Alpaca', 'carnes', 'PE', true, 110, 22.0, 0.0, 2.0, 0.0),
  ('Cuy', 'carnes', 'PE', true, 96, 19.0, 0.0, 1.6, 0.0),

  -- Pescados y mariscos
  ('Bonito', 'pescados', 'PE', false, 144, 23.0, 0.0, 5.0, 0.0),
  ('Jurel', 'pescados', 'PE', false, 124, 21.0, 0.0, 4.0, 0.0),
  ('Perico', 'pescados', 'PE', false, 100, 22.0, 0.0, 1.0, 0.0),
  ('Pejerrey', 'pescados', 'PE', false, 89, 19.0, 0.0, 1.0, 0.0),
  ('Anchoveta', 'pescados', 'PE', true, 131, 20.0, 0.0, 5.0, 0.0),
  ('Choros (mejillones)', 'pescados', 'PE', false, 86, 12.0, 4.0, 2.0, 0.0),
  ('Pulpo', 'pescados', 'PE', false, 82, 15.0, 2.0, 1.0, 0.0),

  -- Lácteos y huevos
  ('Leche entera', 'lacteos', 'PE', false, 61, 3.2, 4.8, 3.3, 0.0),
  ('Leche descremada', 'lacteos', 'PE', false, 34, 3.4, 5.0, 0.1, 0.0),
  ('Yogurt griego natural', 'lacteos', 'PE', false, 100, 9.0, 4.0, 5.0, 0.0),
  ('Queso fresco', 'lacteos', 'PE', false, 264, 17.0, 4.0, 21.0, 0.0),
  ('Queso paria', 'lacteos', 'PE', true, 380, 22.0, 2.0, 31.0, 0.0),
  ('Huevo de gallina', 'huevos', 'PE', false, 155, 13.0, 1.1, 11.0, 0.0),

  -- Grasas
  ('Aceite de oliva', 'grasas', 'PE', false, 884, 0.0, 0.0, 100.0, 0.0),
  ('Semillas de chía', 'grasas', 'PE', false, 486, 17.0, 42.0, 31.0, 34.0),
  ('Nueces', 'grasas', 'PE', false, 654, 15.0, 14.0, 65.0, 7.0),

  -- Bebidas
  ('Chicha morada', 'bebidas', 'PE', true, 50, 0.0, 12.0, 0.0, 0.0),
  ('Café negro (sin azúcar)', 'bebidas', 'PE', false, 2, 0.3, 0.0, 0.0, 0.0),

  -- Snacks
  ('Cancha (maíz tostado)', 'snacks', 'PE', true, 380, 9.0, 71.0, 4.0, 5.0),
  ('Habas tostadas', 'snacks', 'PE', true, 387, 24.0, 60.0, 1.5, 9.0)

on conflict (name) where professional_id is null do nothing;
