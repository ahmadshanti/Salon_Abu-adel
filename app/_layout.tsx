import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

// Customer app: every screen can be browsed signed out. Only the booking
// confirmation and the signed-in part of «حسابي» ask for an account.
export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }} />
    </>
  );
}
