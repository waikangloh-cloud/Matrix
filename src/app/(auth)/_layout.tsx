import { Stack } from 'expo-router';

export const unstable_settings = { anchor: 'welcome' };

// Screens shown before signing in.
export default function AuthLayout() {
  return (
    <Stack>
      <Stack.Screen name="welcome" options={{ title: 'Welcome' }} />
      <Stack.Screen name="login" options={{ title: 'Sign in' }} />
      <Stack.Screen name="verify" options={{ title: 'Verify account' }} />
    </Stack>
  );
}
