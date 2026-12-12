-- =====================================================================
-- Halimaw Clash online database (Supabase / Postgres)
-- Paste this whole file into: Supabase dashboard > SQL Editor > New query > Run.
-- Safe to run more than once.
-- =====================================================================

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  username    text not null unique check (username ~ '^[a-z0-9_]{3,16}$'),
  wins        int  not null default 0,
  matches     int  not null default 0,
  last_submit timestamptz not null default 'epoch',
  created_at  timestamptz not null default now()
);
create table if not exists public.presence (
  user_id   uuid primary key references public.profiles(id) on delete cascade,
  status    text not null default 'menu',
  last_seen timestamptz not null default now()
);
create table if not exists public.mm_queue (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  room       text not null,
  created_at timestamptz not null default now(),
  last_seen  timestamptz not null default now()
);
-- each player reports their own result; a match counts once both reports agree
create table if not exists public.online_reports (
  match_key  text not null,
  reporter   uuid not null references public.profiles(id) on delete cascade,
  opponent   uuid not null references public.profiles(id) on delete cascade,
  my_char    int  not null,
  opp_char   int  not null,
  won        boolean not null,
  my_rounds  int  not null,
  opp_rounds int  not null,
  created_at timestamptz not null default now(),
  primary key (match_key, reporter)
);
create table if not exists public.online_matches (
  match_key     text primary key,
  played_at     timestamptz not null default now(),
  winner        uuid references public.profiles(id) on delete cascade,
  loser         uuid references public.profiles(id) on delete cascade,
  winner_char   int not null,
  loser_char    int not null,
  winner_rounds int not null,
  loser_rounds  int not null
);
create index if not exists om_played on public.online_matches (played_at desc);
create index if not exists om_winner on public.online_matches (winner, played_at desc);
create index if not exists om_loser  on public.online_matches (loser, played_at desc);
create index if not exists orep_reporter on public.online_reports (reporter, created_at desc);

create or replace function public.week_start()
returns date language sql stable as $$ select (date_trunc('week', now() at time zone 'utc'))::date $$;

-- Nobody can read or write the tables directly. Everything goes through the functions below.
alter table public.profiles       enable row level security;
alter table public.presence       enable row level security;
alter table public.mm_queue       enable row level security;
alter table public.online_reports enable row level security;
alter table public.online_matches enable row level security;
revoke all on public.profiles, public.presence, public.mm_queue, public.online_reports, public.online_matches from anon, authenticated;

-- ---------- accounts ----------
create or replace function public.username_free(name text)
returns boolean language sql security definer set search_path = public as $$
  select not exists (select 1 from public.profiles where username = lower(name));
$$;

create or replace function public.claim_username(name text)
returns text language plpgsql security definer set search_path = public as $$
declare u text := lower(trim(name));
begin
  if auth.uid() is null then return 'not_signed_in'; end if;
  if u !~ '^[a-z0-9_]{3,16}$' then return 'invalid'; end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then return 'already'; end if;
  insert into public.profiles (id, username) values (auth.uid(), u);
  return 'ok';
exception when unique_violation then
  return 'taken';
end $$;

create or replace function public.my_profile()
returns json language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found then return null; end if;
  return json_build_object('username', p.username, 'wins', p.wins, 'matches', p.matches);
end $$;

-- ---------- Arcade (vs CPU) results ----------
create or replace function public.submit_match(won boolean)
returns json language plpgsql security definer set search_path = public as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found then return json_build_object('ok', false, 'error', 'no_profile'); end if;
  if now() - p.last_submit < interval '15 seconds' then return json_build_object('ok', false, 'error', 'too_fast'); end if;
  update public.profiles set wins = wins + (case when won then 1 else 0 end), matches = matches + 1, last_submit = now()
   where id = p.id;
  return json_build_object('ok', true);
end $$;

-- ---------- who is online ----------
create or replace function public.heartbeat(st text default 'menu')
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid()) then return false; end if;
  if st not in ('menu','queue','lobby','playing') then st := 'menu'; end if;
  insert into public.presence (user_id, status, last_seen) values (auth.uid(), st, now())
  on conflict (user_id) do update set status = excluded.status, last_seen = now();
  return true;
end $$;

create or replace function public.online_players()
returns table (username text, status text)
language sql security definer set search_path = public as $$
  select p.username, o.status from public.presence o join public.profiles p on p.id = o.user_id
  where o.last_seen > now() - interval '75 seconds'
  order by (o.status = 'queue') desc, p.username limit 200;
$$;

-- ---------- Quick Match ----------
-- The caller opens a room first, then asks for a match. If someone is already waiting, the
-- caller gets THEIR room (join as guest). If not, the caller waits in the queue as host.
create or replace function public.quick_match(room text)
returns json language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r record;
begin
  if me is null or not exists (select 1 from public.profiles where id = me) then return json_build_object('role','error','msg','Sign in first'); end if;
  if room !~ '^[A-Z0-9]{5,8}$' then return json_build_object('role','error','msg','Bad room code'); end if;
  perform pg_advisory_xact_lock(771002);
  delete from public.mm_queue where last_seen < now() - interval '30 seconds';
  delete from public.mm_queue where user_id = me;
  select q.user_id, q.room, p.username into r
    from public.mm_queue q join public.profiles p on p.id = q.user_id
    order by q.created_at limit 1;
  if found then
    delete from public.mm_queue where user_id = r.user_id;
    insert into public.presence (user_id, status) values (me, 'lobby')
      on conflict (user_id) do update set status = 'lobby', last_seen = now();
    update public.presence set status = 'lobby' where user_id = r.user_id;
    return json_build_object('role','guest','room',r.room,'opponent',r.username);
  end if;
  insert into public.mm_queue (user_id, room) values (me, room);
  insert into public.presence (user_id, status) values (me, 'queue')
    on conflict (user_id) do update set status = 'queue', last_seen = now();
  return json_build_object('role','host','room',room);
end $$;

create or replace function public.qm_keep()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.mm_queue set last_seen = now() where user_id = auth.uid();
  return found;
end $$;

create or replace function public.cancel_quick_match()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  delete from public.mm_queue where user_id = auth.uid();
  return true;
end $$;

-- ---------- online results ----------
create or replace function public.submit_online_result(match_key text, opponent text, my_char int, opp_char int,
                                                       won boolean, my_rounds int, opp_rounds int)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); op uuid; o public.online_reports;
begin
  if me is null then return 'auth'; end if;
  if match_key !~ '^[A-Za-z0-9]{8,40}$' then return 'bad_key'; end if;
  if my_char not between 0 and 7 or opp_char not between 0 and 7
     or my_rounds not between 0 and 3 or opp_rounds not between 0 and 3 then return 'bad_data'; end if;
  select id into op from public.profiles where username = lower(opponent);
  if op is null or op = me then return 'no_opponent'; end if;
  if exists (select 1 from public.online_reports where reporter = me and created_at > now() - interval '10 seconds') then return 'too_fast'; end if;
  insert into public.online_reports (match_key, reporter, opponent, my_char, opp_char, won, my_rounds, opp_rounds)
    values (match_key, me, op, my_char, opp_char, won, my_rounds, opp_rounds)
  on conflict do nothing;
  select * into o from public.online_reports r where r.match_key = submit_online_result.match_key and r.reporter = op and r.opponent = me;
  if not found then return 'pending'; end if;
  if o.won = won or o.my_char <> opp_char or o.opp_char <> my_char then return 'disputed'; end if;
  insert into public.online_matches (match_key, winner, loser, winner_char, loser_char, winner_rounds, loser_rounds)
    values (match_key,
            case when won then me else op end, case when won then op else me end,
            case when won then my_char else opp_char end, case when won then opp_char else my_char end,
            case when won then my_rounds else opp_rounds end, case when won then opp_rounds else my_rounds end)
  on conflict do nothing;
  delete from public.online_reports where created_at < now() - interval '7 days';
  return 'confirmed';
end $$;

-- ---------- leaderboards (anyone can read; only usernames and numbers are shown) ----------
create or replace function public.lb_wins(lim int default 20)
returns table (rank bigint, username text, wins int, matches int)
language sql security definer set search_path = public as $$
  select rank() over (order by wins desc, matches asc), username, wins, matches
  from public.profiles where wins > 0 order by 1, username limit least(greatest(lim, 1), 100);
$$;

create or replace function public.lb_online(lim int default 20, wk boolean default false)
returns table (rank bigint, username text, wins bigint, losses bigint)
language sql security definer set search_path = public as $$
  with m as (select * from public.online_matches
             where not wk or played_at >= (public.week_start()::timestamp at time zone 'utc')),
  t as (select u, sum(w) w, sum(l) l from (
          select winner u, 1 w, 0 l from m union all select loser u, 0 w, 1 l from m) x
        where u is not null group by u)
  select rank() over (order by t.w desc, t.l asc), p.username, t.w, t.l
  from t join public.profiles p on p.id = t.u
  order by 1, p.username limit least(greatest(lim, 1), 100);
$$;

create or replace function public.online_history(lim int default 20, mine boolean default false)
returns table (played_at timestamptz, winner text, loser text, winner_char int, loser_char int, winner_rounds int, loser_rounds int)
language sql security definer set search_path = public as $$
  select m.played_at, pw.username, pl.username, m.winner_char, m.loser_char, m.winner_rounds, m.loser_rounds
  from public.online_matches m
  join public.profiles pw on pw.id = m.winner join public.profiles pl on pl.id = m.loser
  where not mine or (auth.uid() is not null and auth.uid() in (m.winner, m.loser))
  order by m.played_at desc limit least(greatest(lim, 1), 100);
$$;

-- ---------- who may call what ----------
revoke execute on all functions in schema public from public;
grant execute on function public.username_free(text)           to anon, authenticated;
grant execute on function public.lb_wins(int)                  to anon, authenticated;
grant execute on function public.lb_online(int, boolean)       to anon, authenticated;
grant execute on function public.online_history(int, boolean)  to anon, authenticated;
grant execute on function public.online_players()              to anon, authenticated;
grant execute on function public.claim_username(text)          to authenticated;
grant execute on function public.my_profile()                  to authenticated;
grant execute on function public.submit_match(boolean)         to authenticated;
grant execute on function public.heartbeat(text)               to authenticated;
grant execute on function public.quick_match(text)             to authenticated;
grant execute on function public.qm_keep()                     to authenticated;
grant execute on function public.cancel_quick_match()          to authenticated;
grant execute on function public.submit_online_result(text, text, int, int, boolean, int, int) to authenticated;
