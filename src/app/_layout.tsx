// Must load first: it reads the answer Google put in the address before anything else changes it.
import '@/logic/google-sign-in';

import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { StoreProvider, useApp } from '@/data/store';

// Which screens can be opened depends on who is signed in.
// The order matters: when nobody is signed in, the first open screen is the sign-in one.
function Screens() {
  const { user } = useApp();

  return (
    <Stack>
      <Stack.Protected guard={user !== null}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="classroom/[id]" options={{ title: 'Classroom', headerBackTitle: 'Back' }} />
      </Stack.Protected>
      <Stack.Protected guard={user?.role === 'student'}>
        <Stack.Screen name="check-in/[lectureId]" options={{ title: 'Send attendance', headerBackTitle: 'Back' }} />
      </Stack.Protected>
      <Stack.Protected guard={user?.role === 'lecturer'}>
        <Stack.Screen name="session/[lectureId]" options={{ title: 'Take attendance', headerBackTitle: 'Back' }} />
        <Stack.Screen name="report/[lectureId]" options={{ title: 'Attendance report', headerBackTitle: 'Back' }} />
        <Stack.Screen name="classroom/new" options={{ title: 'New classroom', headerBackTitle: 'Back' }} />
      </Stack.Protected>
      <Stack.Protected guard={user === null}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
      {/* Open to everyone, so a link from a lecturer works before signing in. */}
      <Stack.Screen name="join" options={{ title: 'Join classroom', headerBackTitle: 'Back' }} />
    </Stack>
  );
}

// Root layout: wraps the whole app.
export default function RootLayout() {
  const scheme = useColorScheme();

  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StoreProvider>
        <Screens />
      </StoreProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
