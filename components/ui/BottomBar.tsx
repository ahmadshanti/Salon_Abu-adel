import { BlurView } from 'expo-blur';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { useContext, useEffect, type ReactNode } from 'react';
import { Keyboard, Platform, StyleSheet, View, type KeyboardEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, hairline, layout, space } from '../../lib/theme';
import { useScreenMargin } from './Screen';

/*
  The main action of a screen, pinned at the bottom over the scroll: a blurred white bar with a hairline on top,
  clear of the home indicator (or sitting on the tab bar inside a tab). It rises with the keyboard, so the button
  stays reachable while typing. Its height is reported through `onHeight`, for the scroll's bottom padding.
*/

export function BottomBar({ children, onHeight }: { children: ReactNode; onHeight?: (height: number) => void }) {
  const insets = useSafeAreaInsets();
  const margin = useScreenMargin();
  // Inside a tab the tab bar already keeps clear of the home indicator.
  const tabBar = useContext(BottomTabBarHeightContext);
  const below = tabBar ? 0 : insets.bottom;
  const lift = useSharedValue(0);

  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const move = (to: number, e?: KeyboardEvent) =>
      (lift.value = withTiming(to, { duration: e?.duration || 250, easing: Easing.bezier(0.17, 0.59, 0.4, 0.77) }));
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) =>
      move(Math.max(0, e.endCoordinates.height - (tabBar ?? 0) - below), e),
    );
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (e) => move(0, e));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [lift, tabBar, below]);

  const raised = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.value }] }));

  return (
    <Animated.View style={[styles.bar, raised]} onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}>
      <BlurView tint="systemChromeMaterialLight" intensity={90} style={StyleSheet.absoluteFill} />
      <View style={styles.wash} />
      <View style={[styles.content, { paddingHorizontal: margin, paddingBottom: below + space[3] }]}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: hairline,
    borderTopColor: colors.line,
    overflow: 'hidden',
  },
  // A light white wash over the blur: the bar reads white, as the brand's surfaces do.
  wash: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.ground, opacity: 0.6 },
  content: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingTop: space[3], minHeight: layout.button + space[6] },
});
