-- Schema PostgreSQL untuk Supabase — Sistem Monitoring Genset PT Adaro Jasa Tirta
-- Jalankan di Supabase SQL Editor, lalu tambahkan SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY ke Environment Variables Vercel.

create table if not exists public.genset_logs (
  id text primary key,
  date text not null,
  time text not null,
  unit_id text not null check (unit_id in ('GS-1', 'GS-2', 'GS-3')),
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_genset_logs_date_unit
  on public.genset_logs (date desc, unit_id);

create table if not exists public.plant_settings (
  id text primary key default 'default',
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.pm_maintenance_logs (
  id text primary key,
  date text not null,
  unit_id text not null check (unit_id in ('GS-1', 'GS-2', 'GS-3')),
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_pm_maintenance_date
  on public.pm_maintenance_logs (date desc, unit_id);

create table if not exists public.audit_logs (
  id text primary key,
  timestamp timestamptz not null default now(),
  actor text not null,
  role text not null,
  action text not null,
  payload jsonb not null
);

create index if not exists idx_audit_logs_ts
  on public.audit_logs (timestamp desc);
