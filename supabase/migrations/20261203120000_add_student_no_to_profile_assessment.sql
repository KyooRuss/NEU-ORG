-- Collect the student's existing profile student number during assessment.
-- The Students admin page already reads this profile column.

-- Keep already-saved legacy numbers valid, while accepting the school's current
-- format for new values. The assessment RPC below only writes the new format.
alter table public.profiles
  drop constraint profiles_student_no_check,
  add constraint profiles_student_no_check check (
    student_no ~ '^[0-9]{2}-[0-9]{5}-[0-9]{3}$'
    or student_no ~ '^[0-9]{4}-[0-9]{5}$'
  );

-- Bring the known demo accounts forward so their assessment field is prefilled
-- with a value in the current format.
update public.profiles as profile
set student_no = seeded.new_student_no
from (values
  ('officer@neuorg.test', '2021-90001', '21-09001-001'),
  ('officer2@neuorg.test', '2022-90002', '22-09002-002'),
  ('student@neuorg.test', '2023-90003', '23-09003-003'),
  ('student2@neuorg.test', '2022-90004', '22-09004-004'),
  ('student3@neuorg.test', '2024-90005', '24-09005-005'),
  ('student4@neuorg.test', '2023-90006', '23-09006-006')
) as seeded(email, old_student_no, new_student_no)
where profile.email = seeded.email
  and profile.student_no = seeded.old_student_no;

drop function public.save_profile_assessment(text, text, text, integer, text[], text[], text[]);

create function public.save_profile_assessment(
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

revoke execute on function public.save_profile_assessment(text, text, text, text, integer, text[], text[], text[])
  from public, anon;
grant execute on function public.save_profile_assessment(text, text, text, text, integer, text[], text[], text[])
  to authenticated;
