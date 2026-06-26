-- ============================================================
-- Zendo: Supabase Database Schema
-- ============================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================================
-- PROFILES
-- ============================================================
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  display_name text,
  avatar_url text,
  pomodoro_work_min int not null default 25,
  pomodoro_short_break_min int not null default 5,
  pomodoro_long_break_min int not null default 15,
  pomodoro_rounds int not null default 4,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);
create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- TASKS
-- ============================================================
create type public.urgency_level as enum ('low', 'medium', 'high');
create type public.energy_level as enum ('low', 'medium', 'high');

create table public.tasks (
  id uuid not null default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  title text not null,
  description text,
  urgency public.urgency_level not null default 'medium',
  energy public.energy_level not null default 'medium',
  category text,
  completed boolean not null default false,
  due_date timestamptz,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tasks enable row level security;

create policy "Users can view own tasks"
  on public.tasks for select using (auth.uid() = user_id);
create policy "Users can insert own tasks"
  on public.tasks for insert with check (auth.uid() = user_id);
create policy "Users can update own tasks"
  on public.tasks for update using (auth.uid() = user_id);
create policy "Users can delete own tasks"
  on public.tasks for delete using (auth.uid() = user_id);

create index idx_tasks_user on public.tasks(user_id);
create index idx_tasks_completed on public.tasks(user_id, completed);

-- ============================================================
-- POMODORO LOGS
-- ============================================================
create type public.pomodoro_type as enum ('work', 'short_break', 'long_break');

create table public.pomodoro_logs (
  id uuid not null default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  type public.pomodoro_type not null,
  duration_seconds int not null,
  task_id uuid references public.tasks(id) on delete set null,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

alter table public.pomodoro_logs enable row level security;

create policy "Users can view own logs"
  on public.pomodoro_logs for select using (auth.uid() = user_id);
create policy "Users can insert own logs"
  on public.pomodoro_logs for insert with check (auth.uid() = user_id);
create policy "Users can update own logs"
  on public.pomodoro_logs for update using (auth.uid() = user_id);

create index idx_pomodoro_user on public.pomodoro_logs(user_id);
