-- Suspended and inactive profiles may authenticate with Supabase, but they
-- must not use the mobile or web application. Keep their own profile readable
-- so the client can explain why access was denied.

create or replace function public.is_active_user()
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
      and status = 'active'
  );
$$;

revoke execute on function public.is_active_user() from public, anon;
grant execute on function public.is_active_user() to authenticated;

-- Existing admin-only policies and security-definer RPCs rely on is_admin().
-- An admin marked inactive must not retain those privileges either.
create or replace function public.is_admin()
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
      and status = 'active'
  );
$$;

-- Officers' policies and RPCs rely on this helper, so it must also reject an
-- officer whose account has been suspended or made inactive.
create or replace function public.is_officer_of(target_org text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active_user() and exists (
    select 1
    from public.officers
    where profile_id = (select auth.uid())
      and organization_id::text = target_org
      and status = 'active'
      and archived_at is null
  );
$$;

-- Add a restrictive policy to every RLS-protected public table, so existing
-- permissive policies cannot grant a suspended user access to app data.
do $$
declare
  protected_table text;
begin
  for protected_table in
    select relation.relname
    from pg_class as relation
    join pg_namespace as namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public'
      and relation.relkind in ('r', 'p')
      and relation.relrowsecurity
      and relation.relname <> 'profiles'
  loop
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated using ((select public.is_active_user())) with check ((select public.is_active_user()))',
      'active_accounts_only',
      protected_table
    );
  end loop;
end;
$$;

-- A suspended user can read their own status to receive an inline explanation.
-- They still need an existing permissive policy for any operation, and the
-- following restrictive write policies require an active account.
create policy "Active accounts or profile owner can read profiles"
  on public.profiles as restrictive for select to authenticated
  using ((select public.is_active_user()) or id = (select auth.uid()));

create policy "Active accounts can insert profiles"
  on public.profiles as restrictive for insert to authenticated
  with check ((select public.is_active_user()));

create policy "Active accounts can update profiles"
  on public.profiles as restrictive for update to authenticated
  using ((select public.is_active_user()))
  with check ((select public.is_active_user()));

create policy "Active accounts can delete profiles"
  on public.profiles as restrictive for delete to authenticated
  using ((select public.is_active_user()));

-- Storage has its own RLS table. Public bucket URLs remain public by design;
-- authenticated storage operations require an active account.
create policy "Active accounts only for storage objects"
  on storage.objects as restrictive for all to authenticated
  using ((select public.is_active_user()))
  with check ((select public.is_active_user()));

-- These RPCs run as their owner and therefore need an explicit account check;
-- ordinary table RLS alone does not constrain SECURITY DEFINER functions.
create or replace function public.accept_terms(version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_active_user() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;

  update public.profiles
  set terms_version = version,
      terms_accepted_at = now()
  where id = (select auth.uid());
end;
$$;

create or replace function public.save_profile_assessment(
  p_student_no text,
  p_first_name text,
  p_last_name text,
  p_department text,
  p_year_level integer,
  p_interests text[],
  p_skills text[],
  p_activities text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  student_no_clean text := trim(coalesce(p_student_no, ''));
  first_name_clean text := trim(coalesce(p_first_name, ''));
  last_name_clean text := trim(coalesce(p_last_name, ''));
  department_clean text := trim(coalesce(p_department, ''));
  interests_clean text[] := public.clean_labels(p_interests);
  skills_clean text[] := public.clean_labels(p_skills);
  activities_clean text[] := public.clean_labels(p_activities);
begin
  if (select auth.uid()) is null then
    raise exception 'You need to be logged in.';
  end if;
  if not public.is_active_user() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;
  if student_no_clean !~ '^[0-9]{2}-[0-9]{5}-[0-9]{3}$' then
    raise exception 'Enter your student number in the format NN-NNNNN-NNN.';
  end if;
  if exists (
    select 1
    from public.profiles
    where student_no = student_no_clean
      and id <> (select auth.uid())
  ) then
    raise exception 'That student number is already in use.';
  end if;
  if first_name_clean = '' or last_name_clean = '' then
    raise exception 'Enter your first and last name.';
  end if;
  if department_clean = '' then
    raise exception 'Choose your program.';
  end if;
  if p_year_level is null or p_year_level not between 1 and 5 then
    raise exception 'Choose your year level.';
  end if;
  if cardinality(interests_clean) = 0 then
    raise exception 'Choose at least one interest or hobby.';
  end if;
  if greatest(cardinality(interests_clean), cardinality(skills_clean), cardinality(activities_clean)) > 30 then
    raise exception 'That''s too many choices in one list.';
  end if;
  if exists (
    select 1
    from unnest(interests_clean || skills_clean || activities_clean) as label
    where char_length(label) > 40
  ) then
    raise exception 'Keep each choice under 40 characters.';
  end if;

  update public.profiles
  set student_no = student_no_clean,
      first_name = first_name_clean,
      last_name = last_name_clean,
      full_name = first_name_clean || ' ' || last_name_clean,
      department = department_clean,
      year_level = p_year_level,
      interests = interests_clean,
      skills = skills_clean,
      preferred_activities = activities_clean,
      assessment_completed_at = now()
  where id = (select auth.uid());
end;
$$;

create or replace function public.rating_code_required(target_event uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active_user()
    and exists (select 1 from public.event_rating_codes where event_id = target_event);
$$;

create or replace function public.check_rating_code(target_event uuid, entered_code text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_active_user() and coalesce(
    (
      select code = upper(regexp_replace(coalesce(entered_code, ''), '\s', '', 'g'))
      from public.event_rating_codes
      where event_id = target_event
    ),
    true
  );
$$;

create or replace function public.submit_event_feedback(
  target_event uuid,
  entered_code text,
  execution smallint,
  program_content smallint,
  engagement smallint,
  audio_visual smallint,
  registration smallint,
  instructions smallint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Log in to rate events.' using errcode = '42501';
  end if;
  if not public.is_active_user() then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.events
    where events.id = target_event
      and events.status = 'approved'
      and coalesce(events.ends_at, events.starts_at) < now()
  ) then
    raise exception 'This event can''t be rated yet.' using errcode = '42501';
  end if;

  if not public.check_rating_code(target_event, entered_code) then
    raise exception 'The rating code is incorrect.' using errcode = '22023';
  end if;

  insert into public.event_feedback (
    event_id, profile_id, execution, program_content, engagement, audio_visual, registration, instructions
  )
  values (
    target_event, auth.uid(), execution, program_content, engagement, audio_visual, registration, instructions
  );
end;
$$;

revoke execute on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;
revoke execute on function public.save_profile_assessment(text, text, text, text, integer, text[], text[], text[])
  from public, anon;
grant execute on function public.save_profile_assessment(text, text, text, text, integer, text[], text[], text[])
  to authenticated;
revoke execute on function public.rating_code_required(uuid) from public, anon;
grant execute on function public.rating_code_required(uuid) to authenticated;
revoke execute on function public.check_rating_code(uuid, text) from public, anon;
grant execute on function public.check_rating_code(uuid, text) to authenticated;
revoke execute on function public.submit_event_feedback(uuid, text, smallint, smallint, smallint, smallint, smallint, smallint)
  from public, anon;
grant execute on function public.submit_event_feedback(uuid, text, smallint, smallint, smallint, smallint, smallint, smallint)
  to authenticated;
