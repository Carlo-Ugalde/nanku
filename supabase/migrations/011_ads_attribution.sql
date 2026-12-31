-- Marca las reservas que llegaron por un anuncio de Google y guarda la cuenta de la mesa (para el ROI).
-- Solo agrega columnas opcionales: las filas y consultas existentes no cambian.
alter table public.reservations
  add column if not exists ad_source     text,
  add column if not exists ad_click_type text,
  add column if not exists ad_click_id   text,
  add column if not exists ad_clicked_at timestamptz,
  add column if not exists bill_amount   numeric(12,2) check (bill_amount > 0),
  add column if not exists bill_currency text check (bill_currency in ('CRC','USD'));
