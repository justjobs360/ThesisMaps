-- Remembers on the account (not just in one browser) that someone has finished
-- or skipped the product tour, so the welcome card doesn't reappear on every new
-- device. Read and written through GET/PUT /api/me/tour.
--
-- Until this is applied the app falls back to the browser-only flag, so it is
-- safe to deploy the code first.
--
-- Apply via Supabase Dashboard → SQL Editor (idempotent).

alter table users
  add column if not exists tour_seen_at timestamptz,
  add column if not exists tour_outcome text check (tour_outcome in ('done', 'skipped'));
