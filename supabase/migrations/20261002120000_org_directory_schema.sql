-- =============================================================================
-- NEU ORG: Org Directory schema (Objective 1, Sub-feature #1)
--
-- Creates:
--   * org_categories  : the 5 fixed org categories (lookup table)
--   * profiles        : one row per signed-in user, holds their role
--   * organizations   : the official list of student organizations
--   * helper functions, triggers, and row level security (RLS) policies
--
-- Access rules (summary):
--   * Anonymous visitors can read nothing.
--   * Signed-in @neu.edu.ph users can read categories and ACTIVE orgs only.
--   * Admins (OSAS) can read every org and create/update orgs.
--   * Nobody can delete orgs through the API; set status to inactive instead.
-- =============================================================================


-- -----------------------------------------------------------------------------
-- 1. Types
-- -----------------------------------------------------------------------------

create type public.org_status as enum ('pending', 'active', 'inactive', 'suspended');

create type public.user_role as enum ('student', 'officer', 'admin');


-- -----------------------------------------------------------------------------
-- 2. Tables
-- -----------------------------------------------------------------------------

create table public.org_categories (
  id         text primary key check (id ~ '^[a-z_]+$'),
  name       text not null unique,
  sort_order smallint not null,
  icon       text
);

comment on table public.org_categories is
  'Fixed list of org categories. Managed through migrations only.';

insert into public.org_categories (id, name, sort_order, icon) values
  ('academic',         'Academic',         1, 'school-outline'),
  ('cultural',         'Cultural',         2, 'color-palette-outline'),
  ('sports',           'Sports',           3, 'basketball-outline'),
  ('religious',        'Religious',        4, 'book-outline'),
  ('special_interest', 'Special Interest', 5, 'sparkles-outline');


create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  full_name  text,
  avatar_url text,
  role       public.user_role not null default 'student',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'One row per user, created automatically on sign-up. Role is admin-controlled.';


create table public.organizations (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (btrim(name) <> ''),
  acronym          text check (acronym is null or btrim(acronym) <> ''),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description      text,
  category_id      text not null references public.org_categories (id) on update cascade,
  logo_path        text,
  status           public.org_status not null default 'pending',
  accredited_until date,
  created_by       uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.organizations is
  'Official NEU Main Campus student organizations. Never deleted; use status instead.';
comment on column public.organizations.logo_path is
  'Path inside the org-logos storage bucket, e.g. jpcs/logo.png.';
comment on column public.organizations.accredited_until is
  'Last day of the current accreditation (end of the school year). Informational; visibility is controlled by status.';

-- Names are unique regardless of capitalization ("JPCS" = "jpcs").
create unique index organizations_name_key on public.organizations (lower(name));
create index organizations_status_idx on public.organizations (status);
create index organizations_category_id_idx on public.organizations (category_id);
create index organizations_created_by_idx on public.organizations (created_by);


-- -----------------------------------------------------------------------------
-- 3. Helper functions
-- -----------------------------------------------------------------------------

-- True when the current user is an admin. SECURITY DEFINER lets it read
-- profiles without re-triggering the profiles RLS policies (which call it).
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

-- True when the signed-in user's email is an NEU institutional address.
-- Backup check; the sign-up hook (added in the auth step) is the main gate.
create function public.is_neu_user()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(lower((select auth.jwt()) ->> 'email'), '') like '%@neu.edu.ph';
$$;

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_neu_user() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_neu_user() to authenticated;


-- -----------------------------------------------------------------------------
-- 4. Triggers
-- -----------------------------------------------------------------------------

-- Keep updated_at current on every update.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger organizations_set_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();


-- Create a profile automatically when a new user signs up.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- Stop non-admin app users from changing their own role or email.
-- Changes made directly in the database (SQL editor, migrations) are allowed,
-- which is how the first admin gets promoted.
create function public.protect_profile_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and not public.is_admin()
     and (new.role is distinct from old.role or new.email is distinct from old.email)
  then
    raise exception 'Only admins can change a user''s role or email'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_protect_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();


-- Give profiles to any users who signed up before this migration
-- (e.g. accounts made with the placeholder email/password login).
insert into public.profiles (id, email, full_name, avatar_url)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
  u.raw_user_meta_data ->> 'avatar_url'
from auth.users u
where u.email is not null
on conflict (id) do nothing;


-- -----------------------------------------------------------------------------
-- 5. Table privileges
-- Start from nothing and grant only what the app needs. RLS then narrows
-- these down to specific rows.
-- -----------------------------------------------------------------------------

revoke all on public.org_categories, public.profiles, public.organizations from anon, authenticated;

grant select                 on public.org_categories to authenticated;
grant select, update         on public.profiles       to authenticated;
grant select, insert, update on public.organizations  to authenticated;


-- -----------------------------------------------------------------------------
-- 6. Row level security
-- -----------------------------------------------------------------------------

alter table public.org_categories enable row level security;
alter table public.profiles       enable row level security;
alter table public.organizations  enable row level security;


-- org_categories ---------------------------------------------------------------

create policy "NEU users can read categories"
  on public.org_categories for select
  to authenticated
  using ((select public.is_neu_user()));


-- organizations ----------------------------------------------------------------

create policy "NEU users can read active orgs"
  on public.organizations for select
  to authenticated
  using (status = 'active' and (select public.is_neu_user()));

create policy "Admins can read all orgs"
  on public.organizations for select
  to authenticated
  using ((select public.is_admin()));

create policy "Admins can create orgs"
  on public.organizations for insert
  to authenticated
  with check ((select public.is_admin()));

create policy "Admins can update orgs"
  on public.organizations for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));


-- profiles ---------------------------------------------------------------------

create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Admins can read all profiles"
  on public.profiles for select
  to authenticated
  using ((select public.is_admin()));

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Admins can update any profile"
  on public.profiles for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
