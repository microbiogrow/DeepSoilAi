-- Create required extension for UUID generation
create extension if not exists pgcrypto;

-- Create API keys table
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  tenant text not null,
  environment text not null check (environment in ('prod','staging','dev')),
  key_hash text not null unique,
  scopes text[] not null default '{}',
  created_at timestamptz not null default now(),
  expires_at timestamptz null,
  revoked_at timestamptz null,
  last_used_at timestamptz null,
  notes text null
);

create index if not exists idx_api_keys_tenant on public.api_keys(tenant);
create index if not exists idx_api_keys_environment on public.api_keys(environment);

-- Enable RLS to prevent client-side access; use service role for management
alter table public.api_keys enable row level security;
