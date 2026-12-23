create table if not exists players (
  id text primary key,
  display_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists daily_scores (
  player_id text not null references players(id) on delete cascade,
  language text not null check (language in ('fr', 'en', 'de')),
  puzzle_date date not null,
  found_count integer not null default 0 check (found_count >= 0),
  hints_used integer not null default 0 check (hints_used >= 0),
  updated_at timestamptz not null default now(),
  primary key (player_id, language, puzzle_date)
);

create index if not exists daily_scores_leaderboard_idx
  on daily_scores (language, puzzle_date, found_count desc, hints_used asc);
