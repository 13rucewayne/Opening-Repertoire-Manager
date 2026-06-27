import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import React, { useEffect } from 'react';
import { Alert } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import { RepertoireProvider } from '@/contexts/RepertoireContext';
import { getLastBackupReminderDate, markBackupReminderShown } from '@/utils/storage';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

async function checkBackupReminder() {
  try {
    const last = await getLastBackupReminderDate();
    const now = Date.now();
    if (!last || now - last.getTime() > THIRTY_DAYS_MS) {
      await markBackupReminderShown();
      Alert.alert(
        'Monthly Backup Reminder',
        "It's been a month! Export your PGN files and save them somewhere safe — cloud storage, email, or a USB drive — so your repertoires are never lost.",
        [{ text: 'Got it', style: 'default' }]
      );
    }
  } catch (_) {}
}

function RootLayoutNav() {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="repertoire/[id]" options={{ headerBackTitle: 'Back' }} />
      <Stack.Screen name="board" options={{ headerBackTitle: 'Back', presentation: 'card' }} />
      <Stack.Screen name="drill" options={{ headerBackTitle: 'Back', presentation: 'card' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
      checkBackupReminder();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <RepertoireProvider>
            <GestureHandlerRootView>
              <KeyboardProvider>
                <RootLayoutNav />
              </KeyboardProvider>
            </GestureHandlerRootView>
          </RepertoireProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
