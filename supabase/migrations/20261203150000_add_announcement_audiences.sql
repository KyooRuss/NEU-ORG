-- The old 'department' audience meant members of the posting organization.
-- Preserve those recipients under an explicit organization audience, then use
-- 'department' for profiles whose department matches the organization's.

alter table public.announcements
  drop constraint if exists announcements_audience_check;

update public.announcements
set audience = 'organization'
where audience = 'department';

alter table public.announcements
  add constraint announcements_audience_check
  check (audience in ('organization', 'department', 'university'));

drop policy if exists "Members can read their organization's announcements"
  on public.announcements;

create policy "Members can read organization-only announcements"
  on public.announcements for select
  to authenticated
  using (
    audience = 'organization'
    and exists (
      select 1
      from public.organization_members
      where organization_members.organization_id = announcements.organization_id
        and organization_members.profile_id = (select auth.uid())
    )
  );

create policy "Department users can read department announcements"
  on public.announcements for select
  to authenticated
  using (
    audience = 'department'
    and exists (
      select 1
      from public.profiles
      join public.organizations
        on organizations.id = announcements.organization_id
      where profiles.id = (select auth.uid())
        and nullif(trim(profiles.department), '') is not null
        and lower(trim(profiles.department)) = lower(trim(organizations.department))
        and lower(trim(organizations.department)) <> 'university wide'
    )
  );

drop policy if exists "Officers can post announcements for their organization"
  on public.announcements;

create policy "Officers can post announcements for their organization"
  on public.announcements for insert
  to authenticated
  with check (
    public.is_officer_of(organization_id::text)
    and posted_by = (select auth.uid())
    and (
      audience <> 'department'
      or exists (
        select 1
        from public.organizations
        where organizations.id = announcements.organization_id
          and lower(trim(organizations.department)) <> 'university wide'
      )
    )
  );

drop policy if exists "Officers can edit their organization's announcements"
  on public.announcements;

create policy "Officers can edit their organization's announcements"
  on public.announcements for update
  to authenticated
  using (public.is_officer_of(organization_id::text))
  with check (
    public.is_officer_of(organization_id::text)
    and (
      audience <> 'department'
      or exists (
        select 1
        from public.organizations
        where organizations.id = announcements.organization_id
          and lower(trim(organizations.department)) <> 'university wide'
      )
    )
  );
