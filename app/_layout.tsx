import {
  ReadexPro_300Light,
  ReadexPro_400Regular,
  ReadexPro_500Medium,
  ReadexPro_600SemiBold,
  ReadexPro_700Bold,
  useFonts,
} from '@expo-google-fonts/readex-pro';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ReminderTaps } from '../components/ReminderTaps';
import { LaunchOverlay } from '../components/brand/LaunchOverlay';
import { prefetchHome } from '../lib/home-store';
import { startReminders, supported as remindersSupported } from '../lib/reminders';
import { startWishlist } from '../lib/wishlist-store';
import { ToastHost } from '../components/ui/Toast';
import { colors } from '../lib/theme';

// The splash (the seal on white, app.json) stays until the launch overlay has painted its first frame, the same
// picture (components/brand/LaunchOverlay.tsx); the drawing starts once Readex Pro is loaded, so no text ever shows
// in another font.
SplashScreen.preventAutoHideAsync().catch(() => {});

// الرئيسية's data starts loading now, while the logo draws: the saved copy from the phone, then the network (network
// and storage only, nothing rendered), so the home is ready when it shows (lib/home-store.ts).
prefetchHome();
startWishlist();
// The 30-minute booking reminders: reads the saved answer and iOS's permission (never asks), reconciles with the
// account's coming bookings (lib/reminders.ts).
startReminders();

/*
  Customer app: every screen can be browsed signed out. Only the booking confirmation and the signed-in part of
  «حسابي» ask for an account. Arabic, right to left: forcesRTL in app.json (expo-localization) and `direction: 'rtl'`
  here, so the layout is right to left even where the app config isn't applied (Expo Go).
*/
export default function RootLayout() {
  const [loaded, error] = useFonts({
    ReadexPro_300Light,
    ReadexPro_400Regular,
    ReadexPro_500Medium,
    ReadexPro_600SemiBold,
    ReadexPro_700Bold,
  });
  const ready = loaded || !!error;
  const [launching, setLaunching] = useState(true);
  // The app mounts when the launch logo starts to leave, so its first render and data loads don't compete with
  // the drawing (components/brand/LaunchOverlay.tsx).
  const [appShown, setAppShown] = useState(false);
  const showApp = useCallback(() => setAppShown(true), []);
  const endLaunch = useCallback(() => setLaunching(false), []);

  return (
    <GestureHandlerRootView style={{ flex: 1, direction: 'rtl', backgroundColor: colors.ground }}>
      <StatusBar style="dark" />
      {ready && appShown && (
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }}>
          {/* «سلة الطلب»: the website's order sheet, as a sheet over the screen it was opened from. */}
          <Stack.Screen name="cart" options={{ presentation: 'modal', contentStyle: { backgroundColor: colors.surface } }} />
          {/* «دخول» / «حساب جديد»: over the screen that asked, which keeps its state (booking's choice). */}
          <Stack.Screen name="sign-in" options={{ presentation: 'modal' }} />
          {/* The products search: over the screen it was opened from, fading in with the keyboard up. */}
          <Stack.Screen name="search" options={{ animation: 'fade', contentStyle: { backgroundColor: colors.surface } }} />
          {/* Development only: the design pass's component gallery (a long press on the حسابي tab). */}
          <Stack.Screen name="gallery" />
        </Stack>
      )}
      {ready && appShown && remindersSupported && <ReminderTaps />}
      <ToastHost />
      {launching && <LaunchOverlay ready={ready} onLeave={showApp} onDone={endLaunch} />}
    </GestureHandlerRootView>
  );
}
