-- Drop existing tables, functions, and triggers if they exist to ensure clean execution
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.generate_unique_expense_id() cascade;
drop function if exists public.is_group_member(uuid, uuid) cascade;

drop table if exists public.expense_splits cascade;
drop table if exists public.expenses cascade;
drop table if exists public.group_members cascade;
drop table if exists public.groups cascade;
drop table if exists public.profiles cascade;

-- 1. Enable Extensions
create extension if not exists "uuid-ossp";

-- 2. Create Tables
create table public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  email text not null,
  expense_id text not null unique,
  avatar_url text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table public.groups (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  description text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table public.group_members (
  id uuid default gen_random_uuid() primary key,
  group_id uuid references public.groups(id) on delete cascade not null,
  profile_id uuid references public.profiles(id) on delete cascade not null,
  joined_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (group_id, profile_id)
);

create table public.expenses (
  id uuid default gen_random_uuid() primary key,
  group_id uuid references public.groups(id) on delete cascade not null,
  title text not null,
  amount numeric(12, 2) not null check (amount > 0),
  paid_by uuid references public.profiles(id) on delete cascade not null,
  notes text,
  receipt_url text,
  split_method text not null check (split_method in ('equal', 'exact', 'percentage')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table public.expense_splits (
  id uuid default gen_random_uuid() primary key,
  expense_id uuid references public.expenses(id) on delete cascade not null,
  profile_id uuid references public.profiles(id) on delete cascade not null,
  amount numeric(12, 2) not null,
  split_percentage numeric(5, 2),
  split_share numeric(12, 2),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (expense_id, profile_id)
);

-- 3. Indexes for Performance
create index idx_profiles_expense_id on public.profiles(expense_id);
create index idx_group_members_group on public.group_members(group_id);
create index idx_group_members_profile on public.group_members(profile_id);
create index idx_expenses_group on public.expenses(group_id);
create index idx_expense_splits_expense on public.expense_splits(expense_id);
create index idx_expense_splits_profile on public.expense_splits(profile_id);

-- 4. Helper Functions to avoid recursion in RLS
create or replace function public.is_group_member(group_id uuid, user_id uuid)
returns boolean security definer as $$
begin
  return exists (
    select 1 from public.group_members
    where group_members.group_id = $1
      and group_members.profile_id = $2
  );
end;
$$ language plpgsql;

create or replace function public.generate_unique_expense_id()
returns text as $$
declare
  chars text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  result text := '';
  i integer;
  id_exists boolean;
begin
  loop
    result := 'SF-';
    for i in 1..6 loop
      result := result || substr(chars, floor(random() * length(chars) + 1)::integer, 1);
    end loop;
    
    select exists(select 1 from public.profiles where expense_id = result) into id_exists;
    exit when not id_exists;
  end loop;
  
  return result;
end;
$$ language plpgsql volatile;

-- 5. Trigger for New User Creation (Auth -> Profile)
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, email, expense_id, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Saketh User'),
    new.email,
    public.generate_unique_expense_id(),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 6. Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_splits enable row level security;

-- 7. RLS Policies

-- PROFILES
create policy "Allow public profiles lookup" on public.profiles
  for select using (true);

create policy "Allow users to update own profile" on public.profiles
  for update using (auth.uid() = id);

create policy "Allow users to insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

-- 7. RLS Policies

-- PROFILES
create policy "Allow public profiles lookup" on public.profiles
  for select using (true);

create policy "Allow users to update own profile" on public.profiles
  for update using (auth.uid() = id);

create policy "Allow users to insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

-- GROUPS
create policy "Allow group view for members" on public.groups
  for select using (public.is_group_member(id, auth.uid()) or auth.uid() = created_by);

create policy "Allow authenticated users to create groups" on public.groups
  for insert with check (auth.uid() = created_by);

create policy "Allow group creators and members to update groups" on public.groups
  for update using (public.is_group_member(id, auth.uid()));

create policy "Allow group creators to delete groups" on public.groups
  for delete using (auth.uid() = created_by);

-- GROUP MEMBERS
create policy "Allow members to view group roster" on public.group_members
  for select using (public.is_group_member(group_id, auth.uid()));

create policy "Allow group creator or current member to add members" on public.group_members
  for insert with check (
    -- Allow initial setup when group is created (current user is creator of the group)
    exists (
      select 1 from public.groups
      where groups.id = group_id and groups.created_by = auth.uid()
    )
    or
    -- Allow members of the group to add others
    public.is_group_member(group_id, auth.uid())
  );

create policy "Allow group creators to remove members, and members to leave" on public.group_members
  for delete using (
    profile_id = auth.uid()
    or
    exists (
      select 1 from public.groups
      where groups.id = group_id and groups.created_by = auth.uid()
    )
  );

-- EXPENSES
create policy "Allow members to view group expenses" on public.expenses
  for select using (public.is_group_member(group_id, auth.uid()));

create policy "Allow members to create group expenses" on public.expenses
  for insert with check (public.is_group_member(group_id, auth.uid()));

create policy "Allow members to update group expenses" on public.expenses
  for update using (public.is_group_member(group_id, auth.uid()));

create policy "Allow members to delete group expenses" on public.expenses
  for delete using (public.is_group_member(group_id, auth.uid()));

-- EXPENSE SPLITS
create policy "Allow members to view splits for their expenses" on public.expense_splits
  for select using (
    exists (
      select 1 from public.expenses
      where expenses.id = expense_id and public.is_group_member(expenses.group_id, auth.uid())
    )
  );

create policy "Allow members to insert splits" on public.expense_splits
  for insert with check (
    exists (
      select 1 from public.expenses
      where expenses.id = expense_id and public.is_group_member(expenses.group_id, auth.uid())
    )
  );

create policy "Allow members to update splits" on public.expense_splits
  for update using (
    exists (
      select 1 from public.expenses
      where expenses.id = expense_id and public.is_group_member(expenses.group_id, auth.uid())
    )
  );

create policy "Allow members to delete splits" on public.expense_splits
  for delete using (
    exists (
      select 1 from public.expenses
      where expenses.id = expense_id and public.is_group_member(expenses.group_id, auth.uid())
    )
  );

-- 8. Storage bucket receipts setup (metadata insertion, note: bucket itself needs creation via API/Dashboard)
insert into storage.buckets (id, name, public) 
values ('receipts', 'receipts', true)
on conflict (id) do nothing;

create policy "Allow authenticated users to upload receipts" on storage.objects
  for insert with check (
    bucket_id = 'receipts' 
    and auth.role() = 'authenticated'
  );

create policy "Allow public to view receipts" on storage.objects
  for select using (bucket_id = 'receipts');

create policy "Allow owner to delete receipts" on storage.objects
  for delete using (
    bucket_id = 'receipts' 
    and auth.uid() = owner
  );
