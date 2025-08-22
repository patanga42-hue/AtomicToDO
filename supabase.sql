-- AtomicTodo schema
create extension if not exists pgcrypto;

create table if not exists public.profiles (
	user_id uuid primary key,
	is_pro boolean not null default false,
	created_at timestamp with time zone not null default now()
);

create table if not exists public.tasks (
	id uuid primary key default gen_random_uuid(),
	user_id uuid not null default auth.uid(),
	title text not null,
	is_completed boolean not null default false,
	completed_at timestamp with time zone,
	due_date date,
	recurrence_rule text check (recurrence_rule in ('none','daily','weekly','weekdays') or recurrence_rule is null),
	created_at timestamp with time zone not null default now()
);

-- Indexes
create index if not exists tasks_user_created_idx on public.tasks (user_id, created_at desc);
create index if not exists tasks_due_idx on public.tasks (user_id, due_date);
create index if not exists tasks_completed_idx on public.tasks (user_id, is_completed);

-- RLS
alter table public.profiles enable row level security;
alter table public.tasks enable row level security;

-- Policies: profiles
create policy if not exists "profiles_select_own" on public.profiles for select using (user_id = auth.uid());
create policy if not exists "profiles_insert_self" on public.profiles for insert with check (user_id = auth.uid());
create policy if not exists "profiles_update_self" on public.profiles for update using (user_id = auth.uid());

-- Policies: tasks
create policy if not exists "tasks_select_own" on public.tasks for select using (user_id = auth.uid());
create policy if not exists "tasks_insert_self" on public.tasks for insert with check (user_id = auth.uid());
create policy if not exists "tasks_update_self" on public.tasks for update using (user_id = auth.uid());
create policy if not exists "tasks_delete_self" on public.tasks for delete using (user_id = auth.uid());

-- Realtime
-- Nothing needed; listen via public schema by default.