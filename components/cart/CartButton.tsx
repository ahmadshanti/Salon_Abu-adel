import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet } from 'react-native';
import { useCart } from '../../lib/cart-store';
import { colors, font, radius, space, TOUCH } from '../../lib/theme';
import { AppText } from '../AppText';
import { BrandMark } from '../brand/BrandMark';

/**
 * The website's CartButton: the logo's bottle (adli-bottle-icon-mono.svg) as the cart, 44px, opening «سلة الطلب».
 * The count shows from the first piece (none while empty), absolute inside the button, so it moves nothing, and
 * pulses once on each change (not with reduced motion).
 */
export function CartButton() {
  const { count } = useCart();
  const scale = useRef(new Animated.Value(1)).current;
  const last = useRef(count);

  useEffect(() => {
    if (count === last.current) return;
    last.current = count;
    if (count === 0) return;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.35, duration: 120, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();
    });
  }, [count, scale]);

  return (
    <Pressable
      onPress={() => router.push('/cart')}
      accessibilityRole="button"
      accessibilityLabel={`سلة الطلب: ${count}`}
      hitSlop={4}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <BrandMark kind="bottle" color={colors.ink} height={26} />
      {count > 0 && (
        <Animated.View style={[styles.badge, { transform: [{ scale }] }]} importantForAccessibility="no-hide-descendants">
          <AppText style={styles.count}>{count}</AppText>
        </Animated.View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  badge: {
    position: 'absolute',
    top: 2,
    end: 0,
    minWidth: 20,
    height: 20,
    paddingHorizontal: space[1],
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { ...font(600), fontSize: 13, lineHeight: 18, color: colors.onAccent, textAlign: 'center' },
});
