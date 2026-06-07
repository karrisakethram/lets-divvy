-- SQL script to update RLS policies to use is_group_member function (immune to recursion)

-- 1. Drop existing policies to prevent conflicts
drop policy if exists "Allow public profiles lookup" on public.profiles;
drop policy if exists "Allow users to update own profile" on public.profiles;
drop policy if exists "Allow users to insert own profile" on public.profiles;

drop policy if exists "Allow group view for members" on public.groups;
drop policy if exists "Allow authenticated users to create groups" on public.groups;
drop policy if exists "Allow group creators and members to update groups" on public.groups;
drop policy if exists "Allow group creators to delete groups" on public.groups;

drop policy if exists "Allow members to view group roster" on public.group_members;
drop policy if exists "Allow group creator or current member to add members" on public.group_members;
drop policy if exists "Allow group creators to remove members, and members to leave" on public.group_members;

drop policy if exists "Allow members to view group expenses" on public.expenses;
drop policy if exists "Allow members to create group expenses" on public.expenses;
drop policy if exists "Allow members to update group expenses" on public.expenses;
drop policy if exists "Allow members to delete group expenses" on public.expenses;

drop policy if exists "Allow members to view splits for their expenses" on public.expense_splits;
drop policy if exists "Allow members to insert splits" on public.expense_splits;
drop policy if exists "Allow members to update splits" on public.expense_splits;
drop policy if exists "Allow members to delete splits" on public.expense_splits;


-- 2. Create reverted RLS policies using security definer helper function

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
    exists (
      select 1 from public.groups
      where groups.id = group_id and groups.created_by = auth.uid()
    )
    or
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
