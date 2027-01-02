-- FitCount — initial Supabase backend schema
-- Run this file in the Supabase SQL Editor (or via `supabase db push`).
-- Prerequisite: enable "Anonymous Sign-Ins" in Supabase Dashboard →
-- Authentication → Providers → Anonymous.

create extension if not exists pgcrypto;

-- ---------- Shared updated_at trigger ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- A. PROFILES ----------
-- One row per authenticated (including anonymous) FitCount user.
-- Stores app preferences and custom exercises that are not per-workout rows.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  custom_exercises jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Automatically create a profile row for every new anonymous/auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- B. WORKOUTS ----------
-- Maps 1:1 to FitCount's `fitcount_exercises` records.
-- Composite primary key (user_id, id) keeps client-generated IDs scoped per user.
create table if not exists public.workouts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  id text not null,
  exercise_name text not null,
  exercise_type text not null,          -- category (Push-ups, Squats, Running, ...)
  exercise_unit text not null,          -- Reps, KM, Minutes, Seconds
  value numeric not null check (value > 0),
  reps numeric,                         -- populated when exercise_unit = 'Reps'
  distance numeric,                     -- populated when exercise_unit = 'KM'
  duration numeric,                     -- populated for Minutes / Seconds
  workout_date date not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_workouts_user_date on public.workouts (user_id, workout_date desc);
create index if not exists idx_workouts_user_created on public.workouts (user_id, created_at desc);

drop trigger if exists trg_workouts_updated_at on public.workouts;
create trigger trg_workouts_updated_at
  before update on public.workouts
  for each row execute function public.set_updated_at();

-- ---------- C. GOALS ----------
-- Maps 1:1 to FitCount's `fitcount_goals` records.
create table if not exists public.goals (
  user_id uuid not null references public.profiles(id) on delete cascade,
  id text not null,
  goal_type text not null default 'exercise' check (goal_type in ('exercise', 'category')),
  exercise_name text not null,
  category text not null default '',
  unit text not null,
  target_value numeric not null check (target_value > 0),
  goal_period text not null default 'monthly' check (goal_period in ('daily', 'monthly')),
  start_date date not null,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create index if not exists idx_goals_user_start on public.goals (user_id, start_date desc);

drop trigger if exists trg_goals_updated_at on public.goals;
create trigger trg_goals_updated_at
  before update on public.goals
  for each row execute function public.set_updated_at();

-- ---------- D. ACHIEVEMENTS ----------
-- Stores earned medals, deduplicated XP ledger entries and personal records
-- from FitCount's `fitcount_achievements` state without losing history.
create table if not exists public.achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  entry_type text not null check (entry_type in ('medal', 'xp', 'record')),
  entry_key text not null,
  badge_id text,
  badge_name text,
  unlocked_at date,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_type, entry_key)
);

create index if not exists idx_achievements_user_type on public.achievements (user_id, entry_type);

drop trigger if exists trg_achievements_updated_at on public.achievements;
create trigger trg_achievements_updated_at
  before update on public.achievements
  for each row execute function public.set_updated_at();

-- ---------- E. USER_PROGRESS ----------
-- XP, level and streak summary kept in sync with the authoritative records.
create table if not exists public.user_progress (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  total_xp integer not null default 0 check (total_xp >= 0),
  level integer not null default 1 check (level >= 1),
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  last_workout_date date,
  workout_dates jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_progress_updated_at on public.user_progress;
create trigger trg_user_progress_updated_at
  before update on public.user_progress
  for each row execute function public.set_updated_at();

-- ---------- Row Level Security ----------
-- Every user (including anonymous users) may only access their own rows.
alter table public.profiles enable row level security;
alter table public.workouts enable row level security;
alter table public.goals enable row level security;
alter table public.achievements enable row level security;
alter table public.user_progress enable row level security;

-- Profiles (owner column is `id`)
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using (auth.uid() = id);

-- Workouts
drop policy if exists "workouts_select_own" on public.workouts;
create policy "workouts_select_own" on public.workouts
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "workouts_insert_own" on public.workouts;
create policy "workouts_insert_own" on public.workouts
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "workouts_update_own" on public.workouts;
create policy "workouts_update_own" on public.workouts
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "workouts_delete_own" on public.workouts;
create policy "workouts_delete_own" on public.workouts
  for delete to authenticated using (auth.uid() = user_id);

-- Goals
drop policy if exists "goals_select_own" on public.goals;
create policy "goals_select_own" on public.goals
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "goals_insert_own" on public.goals;
create policy "goals_insert_own" on public.goals
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "goals_update_own" on public.goals;
create policy "goals_update_own" on public.goals
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "goals_delete_own" on public.goals;
create policy "goals_delete_own" on public.goals
  for delete to authenticated using (auth.uid() = user_id);

-- Achievements
drop policy if exists "achievements_select_own" on public.achievements;
create policy "achievements_select_own" on public.achievements
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "achievements_insert_own" on public.achievements;
create policy "achievements_insert_own" on public.achievements
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "achievements_update_own" on public.achievements;
create policy "achievements_update_own" on public.achievements
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "achievements_delete_own" on public.achievements;
create policy "achievements_delete_own" on public.achievements
  for delete to authenticated using (auth.uid() = user_id);

-- User progress
drop policy if exists "user_progress_select_own" on public.user_progress;
create policy "user_progress_select_own" on public.user_progress
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "user_progress_insert_own" on public.user_progress;
create policy "user_progress_insert_own" on public.user_progress
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "user_progress_update_own" on public.user_progress;
create policy "user_progress_update_own" on public.user_progress
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "user_progress_delete_own" on public.user_progress;
create policy "user_progress_delete_own" on public.user_progress
  for delete to authenticated using (auth.uid() = user_id);
