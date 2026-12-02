import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { radius, space, text, ui, type TextVariant } from '../../lib/theme';

/*
  Placeholders in the shape of what is loading, instead of spinners: sunk blocks that breathe slowly (still with
  Reduce Motion). Give them the size of the real thing, so nothing jumps when the data arrives.
*/

export function Skeleton({
  width = '100%',
  height,
  round,
  style,
}: {
  width?: DimensionValue;
  height: number;
  /** A circle or pill. */
  round?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReducedMotion();
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    pulse.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(pulse);
  }, [reduce, pulse]);

  const breathe = useAnimatedStyle(() => ({ opacity: 1 - pulse.value * 0.45 }));
  return (
    <Animated.View
      style={[styles.block, { width, height, borderRadius: round ? radius.pill : radius.md / 2 }, breathe, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/** Lines of text loading: the line's real height, the last one shorter. */
export function SkeletonText({ lines = 1, variant = 'body' }: { lines?: number; variant?: TextVariant }) {
  const { fontSize, lineHeight } = text[variant];
  return (
    <View style={{ gap: lineHeight - fontSize }}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} height={fontSize} width={i === lines - 1 && lines > 1 ? '60%' : '100%'} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: ui.skeleton, marginVertical: space[1] / 2 },
});
