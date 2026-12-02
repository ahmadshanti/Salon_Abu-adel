import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useCart } from '../../lib/cart-store';
import { colors, motion, radius, space, TOUCH } from '../../lib/theme';
import { BrandMark } from '../brand/BrandMark';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

/**
 * The cart in the navigation bar: the logo's bottle (adli-bottle-icon-mono, never redrawn) in green, with the count
 * in a green badge from the first piece. The badge pops on every change (not with Reduce Motion); opens «سلة الطلب».
 */
export function CartButton({ previewCount }: { previewCount?: number }) {
  const cart = useCart();
  // The gallery (app/gallery.tsx) shows the badge with a made-up count, never touching the real cart.
  const count = previewCount ?? cart.count;
  const reduce = useReducedMotion();
  const pop = useSharedValue(1);
  const last = useRef(count);

  useEffect(() => {
    if (count === last.current) return;
    last.current = count;
    if (count === 0 || reduce) return;
    pop.value = withSequence(withTiming(1.3, { duration: motion.fast }), withSpring(1, motion.spring));
  }, [count, reduce, pop]);

  const badge = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <PressableScale
      onPress={() => router.push('/cart')}
      haptic="light"
      accessibilityRole="button"
      accessibilityLabel={count > 0 ? `سلة الطلب، ${count}` : 'سلة الطلب'}
      style={styles.button}
    >
      <BrandMark kind="bottle" color={colors.accentInk} height={24} />
      {count > 0 && (
        <Animated.View style={[styles.badge, badge]} importantForAccessibility="no-hide-descendants">
          <View>
            <Text variant="caption" weight={600} tone="onAccent" align="center" tabular>
              {count > 99 ? '99+' : String(count)}
            </Text>
          </View>
        </Animated.View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: space[1],
    left: space[1],
    minWidth: 18,
    height: 18,
    paddingHorizontal: space[1],
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    borderWidth: 1.5,
    borderColor: colors.ground,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
