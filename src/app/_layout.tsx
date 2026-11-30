import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';

import { StoreProvider, useApp } from '@/data/store';

// Which screens can be opened depends on who is signed in.
function Screens() {
  const { user } = useApp();

  return (
    <Stack>
      <Stack.Protected guard={user !== null}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={user?.role === 'student'}>
        <Stack.Screen name="check-in/[lectureId]" options={{ title: 'Send attendance', headerBackTitle: 'Back' }} />
      </Stack.Protected>
      <Stack.Protected guard={user?.role === 'lecturer'}>
        <Stack.Screen name="session/[lectureId]" options={{ title: 'Take attendance', headerBackTitle: 'Back' }} />
      </Stack.Protected>
      <Stack.Protected guard={user === null}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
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
