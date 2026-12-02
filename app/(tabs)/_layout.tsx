import { Tabs } from 'expo-router';
import { CalendarDays, Home, ShoppingBag, User, type LucideIcon } from 'lucide-react-native';
import { colors, font } from '../../lib/theme';

function icon(Icon: LucideIcon) {
  return ({ focused }: { focused: boolean }) => (
    <Icon size={22} color={focused ? colors.accentInk : colors.inkMuted} strokeWidth={focused ? 2 : 1.5} />
  );
}

/** The four tabs, right to left: الرئيسية first. Green for the chosen one (red is for booking buttons only). */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentInk,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: { backgroundColor: colors.ground, borderTopColor: colors.line },
        tabBarLabelStyle: { ...font(500), fontSize: 12, lineHeight: 18 },
        sceneStyle: { backgroundColor: colors.ground },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'الرئيسية', tabBarIcon: icon(Home) }} />
      <Tabs.Screen name="products" options={{ title: 'المنتجات', tabBarIcon: icon(ShoppingBag) }} />
      <Tabs.Screen name="booking" options={{ title: 'احجز', tabBarIcon: icon(CalendarDays) }} />
      <Tabs.Screen name="account" options={{ title: 'حسابي', tabBarIcon: icon(User) }} />
    </Tabs>
  );
}
