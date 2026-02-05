-- Media assets table for linking uploaded files to domain entities
create extension if not exists pgcrypto;

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('sample','slide','frame')),
  entity_id uuid not null,
  bucket text not null,
  path text not null,
  mime text null,
  size bigint null,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  deleted_at timestamptz null
);

create unique index if not exists uq_media_bucket_path on public.media_assets(bucket, path);
create index if not exists idx_media_entity on public.media_assets(entity_type, entity_id);
create index if not exists idx_media_updated_at on public.media_assets(updated_at);

-- Simple version bump on update
create or replace function public.media_assets_bump_version()
returns trigger as $$
begin
  new.version := coalesce(old.version, 1) + 1;
  new.updated_at := now();
  return new;
end;
$$ language plpgsql;

create trigger trg_media_assets_bump
before update on public.media_assets
for each row execute function public.media_assets_bump_version();

-- Enable RLS; backend uses service role
alter table public.media_assets enable row level security;
