import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useSession } from '@/hooks/use-session';
import { supabase } from '@/lib/supabase';

type Profile = { full_name: string | null; role: string };

// TODO(Step 6): replace with the tab layout and the Org Directory.
// For now this confirms sign-in works and the user's profile row is readable.
export default function HomeScreen() {
  const { session } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    supabase
      .from('profiles')
      .select('full_name, role')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setProfile(data);
      });
  }, [userId]);

  async function handleSignOut() {
    setSigningOut(true);
    await supabase.auth.signOut();
  }

  return (
    <SafeAreaView className="flex-1 bg-surface px-7 pt-12">
      <Text className="font-poppins-semibold text-3xl text-brand-ink">You&apos;re signed in</Text>
      <Text className="mt-1 font-poppins text-sm text-zinc-600">{session?.user.email}</Text>

      <View className="mt-8 rounded-xl bg-white p-5">
        {error ? (
          <Text className="font-poppins text-sm text-red-700">Could not load profile: {error}</Text>
        ) : profile ? (
          <>
            <Text className="font-poppins-medium text-base text-brand-ink">
              {profile.full_name ?? 'No name yet'}
            </Text>
            <Text className="mt-1 font-poppins text-sm capitalize text-zinc-600">
              Role: {profile.role}
            </Text>
          </>
        ) : (
          <ActivityIndicator />
        )}
      </View>

      <Pressable
        onPress={handleSignOut}
        disabled={signingOut}
        className="mt-8 h-12 items-center justify-center rounded-full bg-brand-teal active:opacity-80">
        {signingOut ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text className="font-poppins text-base text-white">Sign out</Text>
        )}
      </Pressable>
    </SafeAreaView>
  );
}
