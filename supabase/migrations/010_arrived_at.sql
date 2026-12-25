-- Momento en que el personal marcó que la reserva llegó al restaurante.
alter table public.reservations add column if not exists arrived_at timestamptz;
