-- Professor numbers use the current student number format. Existing professors
-- and pending invites keep a null number until OSAS fills it in.
alter table public.profiles
  add column professor_no text,
  add constraint profiles_professor_no_format_check check (
    professor_no is null or (
      is_professor
      and professor_no ~ '^[0-9]{2}-[0-9]{5}-[0-9]{3}$'
    )
  );

create unique index profiles_professor_no_unique_idx
  on public.profiles (professor_no)
  where professor_no is not null;

alter table public.professor_invites
  add column professor_no text,
  add constraint professor_invites_professor_no_format_check check (
    professor_no is null or professor_no ~ '^[0-9]{2}-[0-9]{5}-[0-9]{3}$'
  );

create unique index professor_invites_professor_no_unique_idx
  on public.professor_invites (professor_no)
  where professor_no is not null;

-- Replace the former two-argument function. Admins now supply a professor
-- number when linking an account or creating an invite.
drop function public.add_professor(text, text);

create function public.add_professor(
  target_email text,
  new_department text,
  new_professor_no text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  clean_email text := lower(trim(target_email));
  clean_department text := trim(new_department);
  clean_professor_no text := trim(new_professor_no);
  target public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Only admins can add professors.' using errcode = '42501';
  end if;

  if clean_email is null or clean_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Enter a valid email address.';
  end if;
  if coalesce(clean_department, '') = '' then
    raise exception 'Choose a department.';
  end if;
  if coalesce(clean_professor_no, '') !~ '^[0-9]{2}-[0-9]{5}-[0-9]{3}$' then
    raise exception 'Enter a professor number in the format NN-NNNNN-NNN.';
  end if;

  -- Serialize reservations so the same number cannot be assigned to a
  -- profile and an invite at the same time.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(clean_professor_no, 0)
  );

  select * into target
  from public.profiles
  where lower(email) = clean_email
  limit 1;

  if exists (
    select 1
    from public.profiles
    where professor_no = clean_professor_no
      and (target.id is null or id <> target.id)
  ) or exists (
    select 1
    from public.professor_invites
    where professor_no = clean_professor_no
      and email <> clean_email
  ) then
    raise exception 'This professor number is already assigned to another professor.';
  end if;

  if target.id is not null then
    if target.role = 'admin' then
      raise exception 'This email belongs to an admin account, which can''t be a professor.';
    end if;

    update public.profiles
    set is_professor = true,
        department = clean_department,
        professor_no = clean_professor_no
    where id = target.id;

    delete from public.professor_invites where email = clean_email;
    return 'linked';
  end if;

  insert into public.professor_invites (email, department, professor_no)
  values (clean_email, clean_department, clean_professor_no)
  on conflict (email) do update
    set department = excluded.department,
        professor_no = excluded.professor_no,
        invited_by = auth.uid(),
        created_at = now();
  return 'invited';
end;
$$;

revoke execute on function public.add_professor(text, text, text) from public, anon;
grant execute on function public.add_professor(text, text, text) to authenticated;

-- Carry the reserved professor number onto the profile when an invite signs in.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite public.professor_invites;
begin
  if lower(coalesce(new.email, '')) not like '%@neu.edu.ph' then
    raise exception 'Only NEU accounts (@neu.edu.ph) can sign up.' using errcode = '42501';
  end if;

  select * into invite
  from public.professor_invites
  where email = lower(new.email);

  if invite.professor_no is not null then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(invite.professor_no, 0)
    );
  end if;

  insert into public.profiles (id, email, full_name, is_professor, department, professor_no)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    invite.email is not null,
    invite.department,
    invite.professor_no
  );

  if invite.email is not null then
    delete from public.professor_invites where email = invite.email;
  end if;

  return new;
end;
$$;
