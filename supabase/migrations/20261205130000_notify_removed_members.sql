-- Keep a short-lived notification record before removing a member. The mobile
-- app derives its feed from current data, so it needs this separate row after
-- organization_members is deleted.
create table public.member_removal_notices (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index member_removal_notices_profile_created_idx
  on public.member_removal_notices (profile_id, created_at desc);

alter table public.member_removal_notices enable row level security;

grant select on public.member_removal_notices to authenticated;

create policy "Users can read their own member removal notices"
  on public.member_removal_notices for select to authenticated
  using (profile_id = (select auth.uid()));

-- Officers and admins use this security-definer function because there is no
-- direct delete policy on organization_members. Record the notice atomically
-- with the membership removal.
create or replace function public.remove_member(target_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  member public.organization_members;
begin
  select * into member
  from public.organization_members
  where id = target_member_id
  for update;

  if not found
    or not (public.is_officer_of(member.organization_id::text) or (select public.is_admin())) then
    raise exception 'This member was not found, or your account is not allowed to remove them.';
  end if;

  insert into public.member_removal_notices (profile_id, organization_id)
  values (member.profile_id, member.organization_id);

  delete from public.organization_members
  where id = target_member_id;
end;
$$;
