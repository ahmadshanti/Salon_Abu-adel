import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { radius, space, text, ui, type TextVariant } from '../../lib/theme';

/*
  Placeholders in the shape of what is loading, instead of spinners: sunk blocks with a soft light passing over
  them, from the start of the line to its end (right to left), on the UI thread (still with Reduce Motion). Give
  them the size of the real thing, so nothing jumps when the data arrives.
*/

/** One pass of the light, then the same again. */
const SHIMMER_MS = 1300;
const LIGHT = [ui.shimmerClear, ui.shimmer, ui.shimmerClear] as const;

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
  const pass = useSharedValue(0);
  const w = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    pass.value = withRepeat(withTiming(1, { duration: SHIMMER_MS, easing: Easing.inOut(Easing.quad) }), -1, false);
    return () => cancelAnimation(pass);
  }, [reduce, pass]);

  const light = useAnimatedStyle(() => ({
    opacity: w.value > 0 ? 1 : 0,
    transform: [{ translateX: interpolate(pass.value, [0, 1], [w.value, -w.value]) }],
  }));

  return (
    <View
      style={[styles.block, { width, height, borderRadius: round ? radius.pill : radius.md / 2 }, style]}
      onLayout={(e) => {
        w.value = e.nativeEvent.layout.width;
      }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {!reduce && (
        <Animated.View style={[StyleSheet.absoluteFill, light]} pointerEvents="none">
          <LinearGradient colors={LIGHT} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
      )}
    </View>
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
  block: { backgroundColor: ui.skeleton, marginVertical: space[1] / 2, overflow: 'hidden' },
});
