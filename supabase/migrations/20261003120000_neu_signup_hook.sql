-- =============================================================================
-- NEU ORG: only @neu.edu.ph accounts can be created
--
-- Supabase Auth calls this function before creating any new user (Google
-- sign-in, email sign-up). Returning an "error" object blocks the sign-up.
--
-- After pushing this migration, turn it on in the Dashboard:
--   Authentication > Auth Hooks > Add hook > "Before User Created"
--   > Postgres function > public.hook_restrict_signup_to_neu
-- =============================================================================

create function public.hook_restrict_signup_to_neu(event jsonb)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  email text := lower(coalesce(event -> 'user' ->> 'email', ''));
begin
  if email like '%@neu.edu.ph' then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'Please sign in with your NEU institutional email (@neu.edu.ph).'
    )
  );
end;
$$;

-- Only Supabase Auth may call the hook; app users cannot.
grant execute on function public.hook_restrict_signup_to_neu(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_restrict_signup_to_neu(jsonb) from public, anon, authenticated;
