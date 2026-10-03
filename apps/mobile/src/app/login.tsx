import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NEU_EMAIL_DOMAIN, signInWithGoogle, signInWithTestAccount } from '@/lib/auth';

// After a successful sign-in the root layout switches to the home screen
// automatically, so this screen only needs to show progress and errors.
export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState<'google' | 'test' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGoogle() {
    setError(null);
    setLoading('google');
    setError(await signInWithGoogle());
    setLoading(null);
  }

  async function handleTestLogin() {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter the test account email and password.');
      return;
    }
    setLoading('test');
    setError(await signInWithTestAccount(email, password));
    setLoading(null);
  }

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-surface"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerClassName="flex-grow"
        keyboardShouldPersistTaps="handled"
        bounces={false}>
        <LinearGradient
          colors={['#4263EB', '#6C9BF8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ height: 340 }}>
          <SafeAreaView edges={['top']} className="flex-1 justify-center px-8 pb-12">
            <Text className="font-display text-7xl text-white">Hello!</Text>
            <Text className="font-poppins-light text-xl text-white">Welcome to OrgFinder</Text>
          </SafeAreaView>
        </LinearGradient>

        <View className="-mt-12 flex-1 rounded-t-[48px] bg-surface px-7 pb-10 pt-12">
          <Text className="mb-2 font-poppins-semibold text-3xl text-brand-ink">Login</Text>
          <Text className="mb-8 font-poppins text-sm text-zinc-600">
            Sign in with your NEU Google account (@{NEU_EMAIL_DOMAIN}).
          </Text>

          <Pressable
            onPress={handleGoogle}
            disabled={loading !== null}
            className="h-12 flex-row items-center justify-center rounded-full border border-zinc-300 bg-white active:opacity-80">
            {loading === 'google' ? (
              <ActivityIndicator color="#1E2440" />
            ) : (
              <>
                <Ionicons name="logo-google" size={18} color="#EA4335" />
                <Text className="ml-2 font-poppins-medium text-sm text-brand-ink">
                  Continue with Google
                </Text>
              </>
            )}
          </Pressable>

          {error && (
            <View className="mt-4 rounded-xl bg-red-50 px-4 py-3">
              <Text className="font-poppins text-sm text-red-700">{error}</Text>
            </View>
          )}

          {__DEV__ && (
            <>
              <View className="my-6 flex-row items-center">
                <View className="h-px flex-1 bg-zinc-300" />
                <Text className="mx-3 font-poppins text-xs text-zinc-500">
                  Developer test login
                </Text>
                <View className="h-px flex-1 bg-zinc-300" />
              </View>

              <View className="gap-4">
                <Field
                  icon="person"
                  placeholder={`test.student@${NEU_EMAIL_DOMAIN}`}
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoComplete="email"
                  keyboardType="email-address"
                  textContentType="emailAddress"
                />
                <Field
                  icon="lock-closed-outline"
                  placeholder="Password"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoComplete="password"
                  textContentType="password"
                  onSubmitEditing={handleTestLogin}
                />
              </View>

              <Pressable
                onPress={handleTestLogin}
                disabled={loading !== null}
                className="mt-6 h-12 w-40 items-center justify-center self-center rounded-full bg-brand-teal active:opacity-80">
                {loading === 'test' ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text className="font-poppins text-base text-white">Login</Text>
                )}
              </Pressable>
              <Text className="mt-3 text-center font-poppins text-xs text-zinc-500">
                Only shown in development builds.
              </Text>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type FieldProps = TextInputProps & {
  icon: keyof typeof Ionicons.glyphMap;
};

function Field({ icon, ...inputProps }: FieldProps) {
  return (
    <View className="h-14 flex-row items-center rounded-xl bg-field px-4">
      <Ionicons name={icon} size={18} color="#3F3F46" />
      <TextInput
        className="ml-3 flex-1 font-poppins text-sm text-brand-ink"
        placeholderTextColor="#52525B"
        {...inputProps}
      />
    </View>
  );
}
