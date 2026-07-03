-- ============================================
-- 0005 — Catálogo extendido de alimentos
--
-- Suma ~160 alimentos más al catálogo público. Cubre: frutas peruanas
-- y tropicales, más verduras y tubérculos, cereales/derivados, legumbres,
-- carnes y embutidos, pescados y mariscos, lácteos, huevos, bebidas,
-- grasas/semillas/frutos secos, azúcares, comidas preparadas peruanas,
-- snacks, comida internacional común y condimentos.
--
-- Valores por 100 g, aproximados (CENAN / USDA / referencias generales).
-- Idempotente: usa el mismo índice único parcial de la migration 0003.
-- ============================================

insert into public.foods
  (name, category, region, is_typical_peruvian,
   calories_per_100g, protein_g, carbs_g, fat_g, fiber_g)
values
  -- Frutas peruanas y amazónicas
  ('Aguaymanto', 'frutas', 'PE', true, 53, 1.9, 11.2, 0.7, 4.9),
  ('Camu camu', 'frutas', 'PE', true, 28, 0.5, 6.8, 0.2, 1.6),
  ('Cocona', 'frutas', 'PE', true, 39, 0.9, 9.2, 0.2, 0.8),
  ('Guanábana', 'frutas', 'PE', true, 66, 1.0, 16.8, 0.3, 3.3),
  ('Capulí', 'frutas', 'PE', true, 50, 0.9, 12.5, 0.4, 2.1),
  ('Pacae', 'frutas', 'PE', true, 79, 1.0, 20.4, 0.3, 1.4),
  ('Sauco', 'frutas', 'PE', true, 73, 0.7, 18.4, 0.5, 7.0),
  ('Tumbo', 'frutas', 'PE', true, 54, 0.7, 13.0, 0.1, 1.5),
  ('Plátano de seda', 'frutas', 'PE', true, 92, 1.2, 23.0, 0.3, 2.6),
  ('Plátano bellaco', 'frutas', 'PE', true, 116, 1.3, 31.9, 0.4, 2.2),

  -- Frutas comunes
  ('Mandarina', 'frutas', 'PE', false, 53, 0.8, 13.3, 0.3, 1.8),
  ('Naranja', 'frutas', 'PE', false, 47, 0.9, 11.8, 0.1, 2.4),
  ('Limón sutil', 'frutas', 'PE', false, 29, 1.1, 9.3, 0.3, 2.8),
  ('Uva', 'frutas', 'PE', false, 69, 0.7, 18.1, 0.2, 0.9),
  ('Granada', 'frutas', 'PE', false, 83, 1.7, 18.7, 1.2, 4.0),
  ('Kiwi', 'frutas', 'PE', false, 61, 1.1, 14.7, 0.5, 3.0),
  ('Pera', 'frutas', 'PE', false, 57, 0.4, 15.2, 0.1, 3.1),
  ('Durazno', 'frutas', 'PE', false, 39, 0.9, 9.5, 0.3, 1.5),
  ('Ciruela', 'frutas', 'PE', false, 46, 0.7, 11.4, 0.3, 1.4),
  ('Higo fresco', 'frutas', 'PE', false, 74, 0.8, 19.2, 0.3, 2.9),
  ('Pasas', 'frutas', 'PE', false, 299, 3.1, 79.2, 0.5, 3.7),
  ('Melón', 'frutas', 'PE', false, 34, 0.8, 8.2, 0.2, 0.9),
  ('Carambola', 'frutas', 'PE', false, 31, 1.0, 6.7, 0.3, 2.8),

  -- Verduras y hortalizas
  ('Pepinillo', 'verduras', 'PE', false, 15, 0.7, 3.6, 0.1, 0.5),
  ('Apio', 'verduras', 'PE', false, 16, 0.7, 3.0, 0.2, 1.6),
  ('Culantro', 'verduras', 'PE', true, 23, 2.1, 3.7, 0.5, 2.8),
  ('Perejil', 'verduras', 'PE', false, 36, 3.0, 6.3, 0.8, 3.3),
  ('Ajo', 'verduras', 'PE', false, 149, 6.4, 33.0, 0.5, 2.1),
  ('Kión (jengibre)', 'verduras', 'PE', false, 80, 1.8, 17.8, 0.7, 2.0),
  ('Rabanito', 'verduras', 'PE', false, 16, 0.7, 3.4, 0.1, 1.6),
  ('Vainita', 'verduras', 'PE', false, 31, 1.8, 7.0, 0.2, 2.7),
  ('Alcachofa', 'verduras', 'PE', false, 47, 3.3, 10.5, 0.2, 5.4),
  ('Espárrago', 'verduras', 'PE', false, 20, 2.2, 3.9, 0.1, 2.1),
  ('Hongos (champiñones)', 'verduras', 'PE', false, 22, 3.1, 3.3, 0.3, 1.0),
  ('Maíz morado', 'verduras', 'PE', true, 96, 3.4, 21.0, 1.2, 2.7),
  ('Pimiento rojo', 'verduras', 'PE', false, 31, 1.0, 6.0, 0.3, 2.1),
  ('Pimiento verde', 'verduras', 'PE', false, 20, 0.9, 4.6, 0.2, 1.7),
  ('Coliflor', 'verduras', 'PE', false, 25, 1.9, 5.0, 0.3, 2.0),
  ('Repollo', 'verduras', 'PE', false, 25, 1.3, 5.8, 0.1, 2.5),
  ('Acelga', 'verduras', 'PE', false, 19, 1.8, 3.7, 0.2, 1.6),
  ('Berro', 'verduras', 'PE', false, 11, 2.3, 1.3, 0.1, 0.5),
  ('Vainitas chinas', 'verduras', 'PE', false, 42, 2.8, 7.5, 0.2, 2.6),

  -- Tubérculos andinos / raíces
  ('Arracacha', 'tuberculos_andinos', 'PE', true, 100, 1.0, 22.5, 0.3, 1.5),
  ('Ajipa', 'tuberculos_andinos', 'PE', true, 47, 0.7, 11.0, 0.1, 1.5),

  -- Cereales / derivados
  ('Harina de trigo', 'cereales', 'PE', false, 364, 10.3, 76.3, 1.0, 2.7),
  ('Harina de maíz', 'cereales', 'PE', false, 365, 6.9, 76.9, 3.9, 7.3),
  ('Hojuelas de maíz (corn flakes)', 'cereales', 'PE', false, 357, 7.5, 84.0, 0.4, 3.0),
  ('Granola', 'cereales', 'PE', false, 471, 10.1, 64.4, 20.3, 7.0),
  ('Fideos integrales cocidos', 'cereales', 'PE', false, 124, 5.0, 26.5, 0.9, 3.2),
  ('Quinua cocida', 'cereales_andinos', 'PE', true, 120, 4.4, 21.3, 1.9, 2.8),
  ('Galleta de soda', 'cereales', 'PE', false, 421, 9.5, 71.5, 10.3, 2.5),
  ('Tostadas de pan', 'cereales', 'PE', false, 313, 11.7, 60.5, 3.0, 4.3),

  -- Legumbres
  ('Arvejas verdes cocidas', 'legumbres', 'PE', false, 84, 5.4, 15.6, 0.4, 5.5),
  ('Habas verdes', 'legumbres', 'PE', false, 88, 7.9, 17.6, 0.4, 5.4),
  ('Pallar cocido', 'legumbres', 'PE', true, 115, 7.8, 20.9, 0.4, 7.0),
  ('Frijol castilla cocido', 'legumbres', 'PE', true, 116, 7.7, 20.8, 0.5, 6.5),
  ('Soya cocida', 'legumbres', 'PE', false, 173, 16.6, 9.9, 9.0, 6.0),
  ('Hummus', 'legumbres', 'PE', false, 166, 7.9, 14.3, 9.6, 6.0),

  -- Carnes / embutidos
  ('Jamón de pavo', 'carnes', 'PE', false, 104, 16.0, 3.0, 3.0, 0.0),
  ('Salchicha tipo Frankfurt', 'carnes', 'PE', false, 280, 12.0, 4.0, 25.0, 0.0),
  ('Chorizo', 'carnes', 'PE', false, 455, 24.0, 1.9, 38.3, 0.0),
  ('Tocino', 'carnes', 'PE', false, 541, 37.0, 1.4, 42.0, 0.0),
  ('Atún en lata (en agua)', 'pescados', 'PE', false, 116, 26.0, 0.0, 1.0, 0.0),
  ('Atún en lata (en aceite)', 'pescados', 'PE', false, 198, 29.0, 0.0, 8.2, 0.0),
  ('Sardina en lata', 'pescados', 'PE', false, 208, 24.6, 0.0, 11.5, 0.0),
  ('Hígado de res', 'carnes', 'PE', false, 135, 20.4, 3.9, 3.6, 0.0),
  ('Pavita (pechuga)', 'carnes', 'PE', false, 135, 30.0, 0.0, 1.0, 0.0),

  -- Pescados / mariscos
  ('Trucha', 'pescados', 'PE', true, 148, 21.0, 0.0, 6.6, 0.0),
  ('Paiche', 'pescados', 'PE', true, 105, 20.2, 0.0, 2.5, 0.0),
  ('Doncella', 'pescados', 'PE', true, 96, 18.0, 0.0, 2.6, 0.0),
  ('Boquichico', 'pescados', 'PE', true, 121, 19.0, 0.0, 4.8, 0.0),
  ('Langostino', 'pescados', 'PE', false, 99, 24.0, 0.2, 0.3, 0.0),
  ('Conchas de abanico', 'pescados', 'PE', true, 88, 17.0, 2.4, 0.8, 0.0),
  ('Almejas', 'pescados', 'PE', false, 86, 14.7, 3.0, 1.0, 0.0),
  ('Calamar (pota)', 'pescados', 'PE', false, 92, 16.0, 3.0, 1.4, 0.0),

  -- Lácteos
  ('Leche evaporada entera', 'lacteos', 'PE', false, 134, 6.8, 10.0, 7.6, 0.0),
  ('Leche condensada', 'lacteos', 'PE', false, 321, 7.9, 54.4, 8.7, 0.0),
  ('Crema de leche', 'lacteos', 'PE', false, 345, 2.1, 2.8, 37.0, 0.0),
  ('Mantequilla', 'lacteos', 'PE', false, 717, 0.9, 0.1, 81.1, 0.0),
  ('Margarina', 'grasas', 'PE', false, 717, 0.2, 0.7, 80.5, 0.0),
  ('Queso mozzarella', 'lacteos', 'PE', false, 280, 22.2, 2.2, 22.4, 0.0),
  ('Queso parmesano', 'lacteos', 'PE', false, 431, 38.5, 4.1, 28.9, 0.0),
  ('Queso suizo', 'lacteos', 'PE', false, 393, 26.9, 4.4, 31.0, 0.0),
  ('Queso andino', 'lacteos', 'PE', true, 320, 21.0, 3.0, 25.0, 0.0),
  ('Yogur natural entero', 'lacteos', 'PE', false, 61, 3.5, 4.7, 3.3, 0.0),
  ('Yogur natural descremado', 'lacteos', 'PE', false, 56, 5.7, 7.7, 0.2, 0.0),
  ('Leche de soya', 'bebidas', 'PE', false, 33, 3.3, 1.8, 1.6, 0.5),
  ('Leche de almendras', 'bebidas', 'PE', false, 17, 0.6, 1.3, 1.1, 0.4),

  -- Huevos
  ('Huevo de codorniz', 'huevos', 'PE', false, 158, 13.1, 0.4, 11.1, 0.0),
  ('Clara de huevo', 'huevos', 'PE', false, 52, 10.9, 0.7, 0.2, 0.0),

  -- Bebidas
  ('Jugo de naranja natural', 'bebidas', 'PE', false, 45, 0.7, 10.4, 0.2, 0.2),
  ('Jugo de papaya', 'bebidas', 'PE', false, 38, 0.4, 9.5, 0.1, 1.0),
  ('Jugo de maracuyá', 'bebidas', 'PE', false, 52, 0.4, 13.0, 0.1, 0.0),
  ('Limonada (con azúcar)', 'bebidas', 'PE', false, 40, 0.1, 10.0, 0.0, 0.0),
  ('Inca Kola', 'bebidas', 'PE', true, 42, 0.0, 10.6, 0.0, 0.0),
  ('Gaseosa cola regular', 'bebidas', 'PE', false, 42, 0.0, 10.6, 0.0, 0.0),
  ('Gaseosa cola dietética', 'bebidas', 'PE', false, 1, 0.0, 0.0, 0.0, 0.0),
  ('Agua mineral', 'bebidas', 'PE', false, 0, 0.0, 0.0, 0.0, 0.0),
  ('Té verde (taza, sin azúcar)', 'bebidas', 'PE', false, 1, 0.2, 0.0, 0.0, 0.0),
  ('Mate de coca', 'bebidas', 'PE', true, 2, 0.0, 0.4, 0.0, 0.0),
  ('Cerveza', 'bebidas', 'PE', false, 43, 0.5, 3.6, 0.0, 0.0),
  ('Vino tinto', 'bebidas', 'PE', false, 85, 0.1, 2.6, 0.0, 0.0),
  ('Pisco', 'bebidas', 'PE', true, 231, 0.0, 0.0, 0.0, 0.0),

  -- Grasas, semillas, frutos secos
  ('Aceite de canola', 'grasas', 'PE', false, 884, 0.0, 0.0, 100.0, 0.0),
  ('Aceite de coco', 'grasas', 'PE', false, 862, 0.0, 0.0, 100.0, 0.0),
  ('Aceite de girasol', 'grasas', 'PE', false, 884, 0.0, 0.0, 100.0, 0.0),
  ('Mayonesa', 'grasas', 'PE', false, 680, 1.0, 0.6, 74.9, 0.0),
  ('Semillas de linaza', 'grasas', 'PE', false, 534, 18.3, 28.9, 42.2, 27.3),
  ('Semillas de girasol', 'grasas', 'PE', false, 584, 20.8, 20.0, 51.5, 8.6),
  ('Semillas de sésamo', 'grasas', 'PE', false, 573, 17.7, 23.5, 49.7, 11.8),
  ('Maní (cacahuate) tostado', 'grasas', 'PE', false, 567, 25.8, 16.1, 49.2, 8.5),
  ('Almendras', 'grasas', 'PE', false, 579, 21.2, 21.6, 49.9, 12.5),
  ('Pecanas', 'grasas', 'PE', true, 691, 9.2, 13.9, 72.0, 9.6),
  ('Castañas amazónicas (nueces de Brasil)', 'grasas', 'PE', true, 656, 14.3, 12.3, 66.4, 7.5),
  ('Coco fresco', 'grasas', 'PE', false, 354, 3.3, 15.2, 33.5, 9.0),

  -- Azúcares y endulzantes
  ('Azúcar blanca', 'azucares', 'PE', false, 387, 0.0, 100.0, 0.0, 0.0),
  ('Azúcar rubia', 'azucares', 'PE', false, 380, 0.0, 98.1, 0.0, 0.0),
  ('Miel de abeja', 'azucares', 'PE', false, 304, 0.3, 82.4, 0.0, 0.2),
  ('Panela / chancaca', 'azucares', 'PE', true, 386, 0.6, 96.7, 0.0, 0.0),
  ('Mermelada de fresa', 'azucares', 'PE', false, 278, 0.4, 68.9, 0.1, 0.7),
  ('Stevia (polvo)', 'azucares', 'PE', false, 0, 0.0, 0.0, 0.0, 0.0),
  ('Chocolate amargo 70%', 'snacks', 'PE', false, 598, 7.8, 45.9, 42.6, 10.9),
  ('Chocolate con leche', 'snacks', 'PE', false, 535, 7.7, 59.4, 29.7, 3.4),

  -- Comidas preparadas peruanas (referencia por 100 g del plato)
  ('Ceviche de pescado', 'comidas_preparadas', 'PE', true, 115, 18.0, 5.0, 2.5, 0.5),
  ('Lomo saltado', 'comidas_preparadas', 'PE', true, 165, 11.0, 14.0, 7.0, 1.2),
  ('Arroz con pollo', 'comidas_preparadas', 'PE', true, 175, 9.0, 22.0, 5.5, 1.0),
  ('Ají de gallina', 'comidas_preparadas', 'PE', true, 175, 11.0, 13.0, 9.0, 1.2),
  ('Papa a la huancaína', 'comidas_preparadas', 'PE', true, 162, 4.5, 18.0, 8.5, 1.8),
  ('Papa rellena', 'comidas_preparadas', 'PE', true, 195, 7.0, 22.0, 9.0, 2.0),
  ('Causa rellena de pollo', 'comidas_preparadas', 'PE', true, 155, 7.5, 19.0, 5.5, 1.6),
  ('Anticuchos de corazón', 'comidas_preparadas', 'PE', true, 196, 23.0, 4.0, 10.0, 0.5),
  ('Tacu tacu', 'comidas_preparadas', 'PE', true, 175, 6.0, 25.0, 5.5, 3.0),
  ('Tallarín saltado', 'comidas_preparadas', 'PE', true, 180, 8.0, 24.0, 6.0, 1.5),
  ('Pollo a la brasa (1/4 con piel)', 'comidas_preparadas', 'PE', true, 215, 24.0, 0.0, 13.0, 0.0),
  ('Salchipapa', 'comidas_preparadas', 'PE', true, 270, 6.0, 28.0, 15.0, 2.5),
  ('Chicharrón de chancho', 'comidas_preparadas', 'PE', true, 310, 22.0, 1.0, 24.0, 0.0),
  ('Rocoto relleno', 'comidas_preparadas', 'PE', true, 175, 10.0, 10.0, 11.0, 2.5),
  ('Olluquito con charqui', 'comidas_preparadas', 'PE', true, 145, 10.0, 13.0, 6.0, 1.5),
  ('Chupe de camarones', 'comidas_preparadas', 'PE', true, 110, 7.5, 11.0, 4.0, 1.0),
  ('Parihuela', 'comidas_preparadas', 'PE', true, 95, 10.0, 5.0, 3.0, 0.5),
  ('Arroz con mariscos', 'comidas_preparadas', 'PE', true, 165, 9.0, 22.0, 5.0, 1.0),
  ('Locro de zapallo', 'comidas_preparadas', 'PE', true, 135, 5.0, 20.0, 4.0, 2.4),
  ('Sancochado', 'comidas_preparadas', 'PE', true, 130, 9.0, 14.0, 4.5, 2.0),
  ('Juane', 'comidas_preparadas', 'PE', true, 180, 8.0, 22.0, 7.0, 1.2),
  ('Tacacho con cecina', 'comidas_preparadas', 'PE', true, 240, 10.0, 25.0, 11.5, 2.5),
  ('Suspiro a la limeña', 'comidas_preparadas', 'PE', true, 305, 5.0, 50.0, 9.0, 0.3),
  ('Picarones', 'comidas_preparadas', 'PE', true, 270, 4.0, 42.0, 9.5, 1.5),
  ('Mazamorra morada', 'comidas_preparadas', 'PE', true, 135, 1.0, 32.0, 0.4, 0.6),
  ('Arroz con leche', 'comidas_preparadas', 'PE', true, 145, 3.0, 26.0, 3.5, 0.2),
  ('Alfajor', 'comidas_preparadas', 'PE', false, 410, 5.0, 60.0, 17.0, 1.5),
  ('Turron de Doña Pepa', 'comidas_preparadas', 'PE', true, 425, 5.0, 70.0, 14.0, 1.5),

  -- Comida internacional común
  ('Pizza margarita', 'comidas_preparadas', 'PE', false, 266, 11.0, 33.0, 10.0, 2.3),
  ('Hamburguesa simple', 'comidas_preparadas', 'PE', false, 250, 12.0, 24.0, 12.0, 1.0),
  ('Sushi (nigiri salmón)', 'comidas_preparadas', 'PE', false, 145, 6.0, 21.0, 3.0, 0.5),
  ('Sandwich de jamón y queso', 'comidas_preparadas', 'PE', false, 280, 14.0, 26.0, 13.0, 1.5),
  ('Ensalada césar con pollo', 'comidas_preparadas', 'PE', false, 185, 12.0, 8.0, 11.0, 2.0),

  -- Snacks
  ('Galletas dulces (María)', 'snacks', 'PE', false, 444, 7.0, 75.0, 12.5, 2.0),
  ('Papas chips', 'snacks', 'PE', false, 536, 7.0, 53.0, 34.6, 4.8),
  ('Palomitas de maíz (sin grasa)', 'snacks', 'PE', false, 387, 12.9, 77.9, 4.5, 14.5),

  -- Condimentos
  ('Sal de mesa', 'otros', 'PE', false, 0, 0.0, 0.0, 0.0, 0.0),
  ('Pimienta negra', 'otros', 'PE', false, 251, 10.4, 64.0, 3.3, 25.3),
  ('Comino molido', 'otros', 'PE', false, 375, 17.8, 44.2, 22.3, 10.5),
  ('Orégano seco', 'otros', 'PE', false, 265, 9.0, 68.9, 4.3, 42.5),
  ('Mostaza', 'otros', 'PE', false, 66, 4.4, 5.8, 4.0, 3.3),
  ('Ketchup', 'otros', 'PE', false, 101, 1.0, 25.8, 0.1, 0.3),
  ('Vinagre', 'otros', 'PE', false, 21, 0.0, 0.9, 0.0, 0.0),
  ('Salsa de soya', 'otros', 'PE', false, 53, 8.1, 4.9, 0.6, 0.8),
  ('Ají amarillo en pasta', 'otros', 'PE', true, 92, 1.5, 18.0, 1.5, 3.0),
  ('Salsa de rocoto', 'otros', 'PE', true, 80, 1.3, 14.0, 2.0, 2.0)

on conflict (name) where professional_id is null do nothing;
