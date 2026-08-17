import { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

// ─── Auth guard ───────────────────────────────────────────────────────────────
// Redirects to /login when unauthenticated staff tries to reach the tabs,
// and back to /(tabs) after successful login.

function AuthGuard() {
  const { user, isLoading } = useAuth();
  const segments = useSegments();
  const router   = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inTabs  = segments[0] === '(tabs)';
    const inLogin = segments[0] === 'login';

    if (!user && inTabs) {
      router.replace('/login');
    } else if (user && inLogin) {
      router.replace('/(tabs)');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, segments, isLoading]);

  return null;
}

// ─── Root layout ──────────────────────────────────────────────────────────────

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <AuthProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack>
          {/* Entry redirect */}
          <Stack.Screen name="index"  options={{ headerShown: false }} />

          {/* Login (no header) */}
          <Stack.Screen name="login"  options={{ headerShown: false }} />

          {/* Public patient tracking */}
          <Stack.Screen
            name="suivi"
            options={{ headerShown: false }}
          />

          {/* Authenticated staff area */}
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack>

        <AuthGuard />
        <StatusBar style="auto" />
      </ThemeProvider>
    </AuthProvider>
  );
}
