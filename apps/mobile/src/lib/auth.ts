import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { supabase } from '@/lib/supabase';

export const NEU_EMAIL_DOMAIN = 'neu.edu.ph';

const NOT_NEU_MESSAGE = `Please sign in with your NEU institutional email (@${NEU_EMAIL_DOMAIN}).`;

export function isNeuEmail(email: string | null | undefined) {
  return !!email && email.trim().toLowerCase().endsWith(`@${NEU_EMAIL_DOMAIN}`);
}

// Each sign-in function returns an error message to show, or null when there is
// nothing to show (signed in, or the user closed the Google window).

export async function signInWithGoogle(): Promise<string | null> {
  // Where Google sends the user back: neuorg://auth/callback in a development
  // build, exp://<your-ip>:8081/--/auth/callback in Expo Go.
  const redirectTo = Linking.createURL('auth/callback');

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      // Show NEU accounts first in Google's picker. This is only a hint; the
      // sign-up hook in the database is what actually blocks other domains.
      queryParams: { hd: NEU_EMAIL_DOMAIN, prompt: 'select_account' },
    },
  });
  if (error) return error.message;

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return null;

  const params = getUrlParams(result.url);
  if (params.error_description || params.error) {
    return params.error_description || params.error;
  }
  if (!params.code) return 'Google sign-in did not finish. Please try again.';

  const { data: sessionData, error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(params.code);
  if (exchangeError) return exchangeError.message;

  return rejectIfNotNeu(sessionData.user.email);
}

// Development only: sign in with a test account created in the Supabase Dashboard.
export async function signInWithTestAccount(email: string, password: string) {
  if (!isNeuEmail(email)) return NOT_NEU_MESSAGE;

  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error?.message === 'Invalid login credentials') {
    return 'Wrong email or password. Test accounts are created in Supabase Dashboard > Authentication > Users.';
  }
  return error?.message ?? null;
}

// Backup check: accounts from other domains (e.g. made before the sign-up hook
// was enabled) are signed out straight away.
async function rejectIfNotNeu(email: string | undefined) {
  if (isNeuEmail(email)) return null;
  await supabase.auth.signOut();
  return NOT_NEU_MESSAGE;
}

// Reads parameters from both the query string and the #fragment of a URL.
function getUrlParams(url: string) {
  const params: Record<string, string> = {};
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.split('?')[1] ?? '';

  for (const pair of `${query}&${hash}`.split('&')) {
    if (!pair) continue;
    const [key, value = ''] = pair.split('=');
    params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, ' '));
  }
  return params;
}
