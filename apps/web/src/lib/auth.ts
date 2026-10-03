import { supabase } from './supabase'

export const NEU_EMAIL_DOMAIN = 'neu.edu.ph'

export const NOT_NEU_MESSAGE = `Please sign in with your NEU institutional email (@${NEU_EMAIL_DOMAIN}).`

const NOT_CONFIGURED_MESSAGE =
  'Supabase is not configured. Add the required values to apps/web/.env.local.'

export function isNeuEmail(email: string | null | undefined) {
  return !!email && email.trim().toLowerCase().endsWith(`@${NEU_EMAIL_DOMAIN}`)
}

// Each sign-in function returns an error message to show, or null.

// On success the browser leaves for Google, then comes back to this site.
export async function signInWithGoogle() {
  if (!supabase) return NOT_CONFIGURED_MESSAGE

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
      // Show NEU accounts first in Google's picker. This is only a hint; the
      // sign-up hook in the database is what actually blocks other domains.
      queryParams: { hd: NEU_EMAIL_DOMAIN, prompt: 'select_account' },
    },
  })
  return error?.message ?? null
}

// Development only: sign in with a test account created in the Supabase Dashboard.
export async function signInWithTestAccount(email: string, password: string) {
  if (!supabase) return NOT_CONFIGURED_MESSAGE
  if (!isNeuEmail(email)) return NOT_NEU_MESSAGE

  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
  if (error?.message === 'Invalid login credentials') {
    return 'Wrong email or password. Test accounts are created in Supabase Dashboard > Authentication > Users.'
  }
  return error?.message ?? null
}

// When Google sign-in fails (e.g. the NEU-only hook rejected the account),
// Supabase sends the user back with ?error_description=... in the URL.
// Read it once and clean the address bar.
export function takeAuthErrorFromUrl() {
  const query = new URLSearchParams(window.location.search)
  const hash = new URLSearchParams(window.location.hash.slice(1))
  const message =
    query.get('error_description') ??
    hash.get('error_description') ??
    query.get('error') ??
    hash.get('error')

  if (message) window.history.replaceState(null, '', window.location.pathname)
  return message
}
