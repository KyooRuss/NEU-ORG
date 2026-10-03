import { Redirect } from 'expo-router';

import { useSession } from '@/hooks/use-session';

// Entry point: send the user to the right screen for their sign-in state.
export default function Index() {
  const { session } = useSession();
  return <Redirect href={session ? '/home' : '/login'} />;
}
