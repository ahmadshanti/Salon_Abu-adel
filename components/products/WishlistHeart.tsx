import { Heart } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { colors, motion, radius, space, TOUCH, ui } from '../../lib/theme';
import { toggleWishlist, useSaved } from '../../lib/wishlist-store';
import { PressableScale } from '../ui/PressableScale';

/**
 * The heart on a product photo (cards and the product page), the website's WishlistHeart: a 44pt toggle in the photo's
 * top corner on a small white disc, filled green when saved, with a little beat as it fills (not with Reduce Motion).
 * Signed out it saves on this phone; signing in merges the phone's list into the account (lib/wishlist-store.ts).
 */
export function WishlistHeart({ productId, name, size = 18 }: { productId: string; name: string; size?: number }) {
  const saved = useSaved(productId);
  const reduce = useReducedMotion();
  const beat = useSharedValue(1);
  const was = useRef(saved);

  useEffect(() => {
    if (saved && !was.current && !reduce) beat.value = withSequence(withTiming(1.25, { duration: motion.fast }), withSpring(1, motion.spring));
    was.current = saved;
  }, [saved, reduce, beat]);

  const style = useAnimatedStyle(() => ({ transform: [{ scale: beat.value }] }));

  return (
    <PressableScale
      onPress={() => toggleWishlist(productId, !saved)}
      haptic="selection"
      scaleTo={0.9}
      accessibilityRole="togglebutton"
      accessibilityState={{ checked: saved }}
      accessibilityLabel={`احفظ ${name} بالمفضلة`}
      style={styles.button}
    >
      <View style={[styles.disc, { width: size + space[3], height: size + space[3] }]}>
        <Animated.View style={style}>
          <Heart size={size} color={saved ? colors.accent : colors.inkMuted} fill={saved ? colors.accent : 'transparent'} strokeWidth={2} />
        </Animated.View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  button: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  disc: { borderRadius: radius.pill, backgroundColor: ui.card, alignItems: 'center', justifyContent: 'center' },
});
