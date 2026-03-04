create table if not exists public.user_xylo_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  web_search_enabled boolean not null default false,
  chat_model text,
  utility_model text,
  web_browser_model text,
  embedding_model text,
  updated_at timestamptz not null default now()
);

alter table public.user_xylo_settings enable row level security;

drop policy if exists "Users can read own xylo settings" on public.user_xylo_settings;
create policy "Users can read own xylo settings"
  on public.user_xylo_settings
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can upsert own xylo settings" on public.user_xylo_settings;
create policy "Users can upsert own xylo settings"
  on public.user_xylo_settings
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
