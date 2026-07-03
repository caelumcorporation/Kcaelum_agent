-- ============================================
-- 0033 — Pagos recibidos por el profesional
--
-- payments: registro de cobros (efectivo, Yape, Plin, tarjeta, transferencia,
-- prepago) asociados opcionalmente a un paciente y/o a una consulta. Sirve para
-- el modulo de ingresos del profesional.
--
-- RLS por professional_id.
--
-- Aditiva e idempotente.
-- ============================================

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null
    references public.professionals(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete set null,
  consultation_id uuid references public.consultations(id) on delete set null,
  amount numeric(10,2) not null,
  currency text default 'PEN',
  method text check (method in ('cash','yape','plin','card','transfer','prepaid')),
  status text check (status in ('paid','pending','refunded')) default 'paid',
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists payments_prof_paid_idx
  on public.payments (professional_id, paid_at desc);
create index if not exists payments_patient_idx
  on public.payments (patient_id);

alter table public.payments enable row level security;

drop policy if exists "payments_by_professional" on public.payments;
create policy "payments_by_professional" on public.payments
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

comment on table public.payments is
  'Pagos recibidos por el profesional (cash, yape, plin, card, transfer, prepaid).';
