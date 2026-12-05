-- Permit the Auth Admin seeder to recreate its @neuorg.test demo accounts.
-- Ordinary signups still require an @neu.edu.ph address. The seed_account flag
-- is stored in raw_app_meta_data, which clients cannot set or edit.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  invite public.professor_invites;
begin
  if lower(coalesce(new.email, '')) not like '%@neu.edu.ph'
    and not (
      lower(coalesce(new.email, '')) like '%@neuorg.test'
      and new.raw_app_meta_data ->> 'seed_account' = 'true'
    )
  then
    raise exception 'Only NEU accounts (@neu.edu.ph) can sign up.'
      using errcode = '42501';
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
