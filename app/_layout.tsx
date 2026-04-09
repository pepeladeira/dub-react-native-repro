import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useCallback } from 'react';
import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-reanimated';

import { useColorScheme } from '@/components/useColorScheme';
import { EventLogProvider, useEventLog } from '@/lib/event-log';
import { initDub, trackOpen } from '@/lib/dub-debug';

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'index',
};

SplashScreen.preventAutoHideAsync();

function DubInitializer({ children }: { children: React.ReactNode }) {
  const { addEvent } = useEventLog();
  const initialized = useRef(false);

  const handleDubDeepLink = useCallback(
    async (url: string) => {
      addEvent('deep_link_received', { url });

      if (url && url.includes(process.env.EXPO_PUBLIC_DUB_DOMAIN ?? '')) {
        try {
          const result = await trackOpen(url, addEvent);
          if (result?.clickId) {
            await AsyncStorage.setItem('dub_click_id', result.clickId);
            addEvent('click_id_stored', { clickId: result.clickId });
          }
        } catch (error: any) {
          addEvent('track_open_error', { error: error.message, url });
        }
      } else {
        addEvent('deep_link_ignored', { url, reason: 'domain mismatch' });
      }
    },
    [addEvent]
  );

  const trackFirstLaunch = useCallback(async () => {
    const hasLaunched = await AsyncStorage.getItem('dub_has_launched');
    addEvent('first_launch_check', { hasLaunched });

    if (hasLaunched === null) {
      try {
        const result = await trackOpen(undefined, addEvent);
        if (result?.clickId) {
          await AsyncStorage.setItem('dub_click_id', result.clickId);
          addEvent('click_id_stored', { clickId: result.clickId, source: 'first_launch' });
        }
        await AsyncStorage.setItem('dub_has_launched', 'true');
      } catch (error: any) {
        addEvent('first_launch_error', { error: error.message });
      }
    } else {
      const url = await Linking.getInitialURL();
      addEvent('initial_url_check', { url });

      if (url) {
        await handleDubDeepLink(url);
      }
    }
  }, [addEvent, handleDubDeepLink]);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    initDub(addEvent);
    trackFirstLaunch();

    const linkingListener = Linking.addEventListener('url', (event) => {
      addEvent('linking_event', { url: event.url });
      handleDubDeepLink(event.url);
    });

    return () => {
      linkingListener.remove();
    };
  }, [addEvent, trackFirstLaunch, handleDubDeepLink]);

  return <>{children}</>;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return (
    <EventLogProvider>
      <RootLayoutNav />
    </EventLogProvider>
  );
}

function RootLayoutNav() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <DubInitializer>
        <Stack>
          <Stack.Screen name="index" options={{ title: 'Dub SDK Debug' }} />
          <Stack.Screen
            name="product/[id]"
            options={{ title: 'Product Detail' }}
          />
          <Stack.Screen
            name="meta-browser"
            options={{ title: 'Meta In-App Browser Sim', presentation: 'modal' }}
          />
        </Stack>
      </DubInitializer>
    </ThemeProvider>
  );
}
