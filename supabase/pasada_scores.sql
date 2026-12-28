-- Pasada's online ranking. Run this once in Supabase: SQL Editor > New query.
create table public.pasada_scores (
  id bigint generated always as identity primary key,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 12),
  pesos integer not null check (pesos between 1 and 5000),
  trips integer not null check (trips between 0 and 100),
  created_at timestamptz not null default now(),
  -- A trip pays at most 44 pesos; the rest can only come from coins.
  constraint believable_score check (pesos <= trips * 44 + 600)
);

create index pasada_scores_top on public.pasada_scores (pesos desc, created_at);

-- Visitors may read the ranking and add a score. They cannot change or delete.
alter table public.pasada_scores enable row level security;
revoke all on public.pasada_scores from anon, authenticated;
grant select on public.pasada_scores to anon;
grant insert (name, pesos, trips) on public.pasada_scores to anon;

create policy "Anyone can read the ranking" on public.pasada_scores for select to anon using (true);
create policy "Anyone can add a score" on public.pasada_scores for insert to anon with check (true);
