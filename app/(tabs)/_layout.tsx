import { Tabs } from 'expo-router';
import { CalendarDays, Home, ShoppingBag, User, type LucideIcon } from 'lucide-react-native';

const GREEN = '#3E7A5A';
const MUTED = '#6B6B6B';

function icon(Icon: LucideIcon) {
  return ({ focused }: { focused: boolean }) => (
    <Icon size={22} color={focused ? GREEN : MUTED} strokeWidth={focused ? 2 : 1.5} />
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: GREEN,
        tabBarInactiveTintColor: MUTED,
        tabBarStyle: { backgroundColor: '#FFFFFF' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'الرئيسية', tabBarIcon: icon(Home) }} />
      <Tabs.Screen name="products" options={{ title: 'المنتجات', tabBarIcon: icon(ShoppingBag) }} />
      <Tabs.Screen name="booking" options={{ title: 'احجز', tabBarIcon: icon(CalendarDays) }} />
      <Tabs.Screen name="account" options={{ title: 'حسابي', tabBarIcon: icon(User) }} />
    </Tabs>
  );
}
