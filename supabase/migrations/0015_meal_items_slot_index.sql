-- ============================================
-- 0015 — Alternativas de intercambio por slot (L2-T13)
--
-- Permite que un slot dentro de una comida tenga varias alternativas
-- equivalentes ("pollo o pescado o tofu"). Items que compartan
-- meal_id + slot_index dentro de la misma comida son alternativas;
-- order_index sigue ordenando dentro del slot.
--
-- Default 0: items existentes mantienen comportamiento previo (cada
-- item es su propio slot único).
-- ============================================

alter table public.meal_items
  add column if not exists slot_index integer not null default 0;

comment on column public.meal_items.slot_index is
  'Items con mismo (meal_id, slot_index) son alternativas equivalentes del mismo slot. El PDF las renderiza como "X o Y o Z". order_index sigue ordenando dentro del slot.';

create index if not exists idx_meal_items_slot
  on public.meal_items (meal_id, slot_index, order_index);
