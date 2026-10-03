import { Redirect } from 'expo-router';

// Google sign-in returns to neuorg://auth/callback. The sign-in itself is
// finished in lib/auth.ts; on Android the app may also open this route, so
// send the user back to the entry screen instead of showing "Unmatched route".
export default function AuthCallback() {
  return <Redirect href="/" />;
}
