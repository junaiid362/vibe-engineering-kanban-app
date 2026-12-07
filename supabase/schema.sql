-- Meridian schema. Safe to re-run: npm run db:setup

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 80),
  color text not null check (color in ('violet', 'teal', 'blue', 'rose'))
);

create table if not exists public.board_columns (
  id text primary key,
  title text not null check (length(trim(title)) between 1 and 32),
  position smallint not null unique
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 120),
  details text not null default '' check (length(details) <= 2000),
  assignee_id uuid not null references public.profiles (id) on delete cascade,
  column_id text not null references public.board_columns (id),
  created_at timestamptz not null default now()
);

create index if not exists tasks_assignee_id_idx on public.tasks (assignee_id);
create index if not exists tasks_column_id_idx on public.tasks (column_id);

insert into public.board_columns (id, title, position) values
  ('backlog', 'Backlog', 0),
  ('planned', 'Ready to start', 1),
  ('in-progress', 'In progress', 2),
  ('review', 'In review', 3),
  ('done', 'Done', 4)
on conflict (id) do nothing;

-- Access: signed-in users share one board. Columns are fixed; only titles change.
alter table public.profiles enable row level security;
alter table public.board_columns enable row level security;
alter table public.tasks enable row level security;

revoke all on public.profiles, public.board_columns, public.tasks from anon, authenticated;
grant select on public.profiles to authenticated;
grant select, update (title) on public.board_columns to authenticated;
grant select, insert, update (title, details, assignee_id, column_id), delete on public.tasks to authenticated;

drop policy if exists "Signed-in users read profiles" on public.profiles;
create policy "Signed-in users read profiles" on public.profiles for select to authenticated using (true);

drop policy if exists "Signed-in users read columns" on public.board_columns;
create policy "Signed-in users read columns" on public.board_columns for select to authenticated using (true);
drop policy if exists "Signed-in users rename columns" on public.board_columns;
create policy "Signed-in users rename columns" on public.board_columns for update to authenticated using (true) with check (true);

drop policy if exists "Signed-in users read tasks" on public.tasks;
create policy "Signed-in users read tasks" on public.tasks for select to authenticated using (true);
drop policy if exists "Signed-in users add tasks" on public.tasks;
create policy "Signed-in users add tasks" on public.tasks for insert to authenticated with check (true);
drop policy if exists "Signed-in users edit tasks" on public.tasks;
create policy "Signed-in users edit tasks" on public.tasks for update to authenticated using (true) with check (true);
drop policy if exists "Signed-in users delete tasks" on public.tasks;
create policy "Signed-in users delete tasks" on public.tasks for delete to authenticated using (true);

-- Every new user gets a profile. The first user also gets the sample board.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  member_count int;
begin
  select count(*) into member_count from public.profiles;
  insert into public.profiles (id, full_name, color)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)), 80),
    (array['violet', 'teal', 'blue', 'rose'])[member_count % 4 + 1]
  );
  if member_count = 0 then
    insert into public.tasks (title, details, assignee_id, column_id, created_at)
    select title, details, new.id, column_id, now() + make_interval(secs => ord)
    from (values
      ('Explore the onboarding journey', 'Map the first five minutes and find opportunities to make every step feel effortless.', 'backlog', 1),
      ('Define our product voice', 'Bring clarity and personality to the words people see across the product.', 'backlog', 2),
      ('Research customer workflows', 'Gather feedback from early customers to understand how their teams work best.', 'backlog', 3),
      ('Build the component library', 'Create a consistent foundation of buttons, inputs, and navigation patterns.', 'planned', 4),
      ('Plan the launch story', 'Shape a compelling narrative that connects the product to the people it is built for.', 'planned', 5),
      ('Design the workspace', 'Bring the core board experience to life with a focused, intuitive layout.', 'in-progress', 6),
      ('Develop the landing page', 'Turn the approved designs into a fast, responsive first impression.', 'in-progress', 7),
      ('Prepare the launch checklist', 'Align the team on the final details, from quality checks to release communications.', 'in-progress', 8),
      ('Review the visual identity', 'Check typography, color, and brand elements for a cohesive look across every touchpoint.', 'review', 9),
      ('Test the mobile experience', 'Walk through the key flows on smaller screens and capture any rough edges.', 'review', 10),
      ('Set the product direction', 'A shared vision for a calmer, clearer way to move meaningful work forward.', 'done', 11),
      ('Meet our first customers', 'Completed discovery conversations with the teams helping us shape what comes next.', 'done', 12)
    ) as sample (title, details, column_id, ord);
  end if;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
