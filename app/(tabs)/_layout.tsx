import { BlurView } from 'expo-blur';
import { router, Tabs } from 'expo-router';
import { CalendarDays, Home, ShoppingBag, User, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../../lib/haptics';
import { colors, font, hairline, layout, space, text } from '../../lib/theme';

function icon(Icon: LucideIcon) {
  return ({ focused }: { focused: boolean }) => (
    <Icon size={24} color={focused ? colors.accentInk : colors.inkMuted} strokeWidth={focused ? 2.1 : 1.6} />
  );
}

/** The bar's ground: the system's light material under a white wash, a hairline on top. */
function TabBarBackground() {
  return (
    <View style={StyleSheet.absoluteFill}>
      <BlurView tint="systemChromeMaterialLight" intensity={90} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.wash]} />
    </View>
  );
}

/**
 * The four tabs, right to left: الرئيسية first. Green for the chosen one (red is for booking buttons only), a light
 * haptic when the tab changes. In development, a long press on حسابي opens the component gallery (app/gallery.tsx).
 */
export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentInk,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: [styles.bar, { height: layout.tabBar + insets.bottom, paddingBottom: insets.bottom + space[1] }],
        tabBarBackground: () => <TabBarBackground />,
        tabBarLabelStyle: styles.label,
        sceneStyle: { backgroundColor: colors.ground },
      }}
      screenListeners={({ navigation }) => ({
        tabPress: () => {
          if (!navigation.isFocused()) haptics.selection();
        },
      })}
    >
      <Tabs.Screen name="index" options={{ title: 'الرئيسية', tabBarIcon: icon(Home) }} />
      <Tabs.Screen name="products" options={{ title: 'المنتجات', tabBarIcon: icon(ShoppingBag) }} />
      <Tabs.Screen name="booking" options={{ title: 'احجز', tabBarIcon: icon(CalendarDays) }} />
      <Tabs.Screen
        name="account"
        options={{ title: 'حسابي', tabBarIcon: icon(User) }}
        listeners={{
          tabLongPress: () => {
            if (__DEV__) router.push('/gallery');
          },
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { backgroundColor: 'transparent', borderTopWidth: hairline, borderTopColor: colors.line, elevation: 0, paddingTop: space[1] },
  wash: { backgroundColor: colors.ground, opacity: 0.7 },
  // Never squeezed by the icon: Readex Pro's labels are clipped otherwise.
  label: { ...font(500), fontSize: text.caption.fontSize, lineHeight: text.caption.lineHeight, flexShrink: 0 },
});
