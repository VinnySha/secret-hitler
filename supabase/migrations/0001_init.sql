-- Shadow Cabinet: two tables, both locked to the server's secret key.

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status text not null default 'lobby' check (status in ('lobby', 'active', 'finished')),
  version int not null default 1,
  state jsonb,                         -- full game state, including secrets
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games (id) on delete cascade,
  name text not null,
  seat int,                            -- reserved; turn order is kept in games.state
  token_hash text not null,
  is_host boolean not null default false,
  joined_at timestamptz not null default now()
);

create index if not exists players_game_id_idx on public.players (game_id);

-- Row-level security on, with no policies: the public (anon) key can read and write nothing.
alter table public.games enable row level security;
alter table public.players enable row level security;

-- Cleanup for rooms older than 24 hours (run by hand or on a schedule):
--   delete from public.games where created_at < now() - interval '24 hours';
