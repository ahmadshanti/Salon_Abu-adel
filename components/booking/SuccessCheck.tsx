import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, motion, radius } from '../../lib/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

const SIZE = 88;
/** The check's length in the 48-unit box (M14 25 l7 7 l13 -15: 9.9 + 19.8). */
const CHECK = 30;

/**
 * The booking's success mark: a green disc that springs in, then the white check drawn in one stroke. With Reduce
 * Motion it is simply there.
 */
export function SuccessCheck() {
  const reduce = useReducedMotion();
  const disc = useSharedValue(reduce ? 1 : 0.6);
  const draw = useSharedValue(reduce ? 1 : 0);

  useEffect(() => {
    if (reduce) return;
    disc.value = withSpring(1, motion.spring);
    draw.value = withDelay(motion.fast, withTiming(1, { duration: motion.slow, easing: Easing.out(Easing.cubic) }));
  }, [reduce, disc, draw]);

  const discStyle = useAnimatedStyle(() => ({ transform: [{ scale: disc.value }], opacity: Math.min(1, disc.value * 1.6 - 0.6) }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK * (1 - draw.value) }));

  return (
    <View style={styles.box} accessible accessibilityLabel="تم" importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.disc, discStyle]}>
        <Svg width={SIZE} height={SIZE} viewBox="0 0 48 48">
          <Circle cx={24} cy={24} r={24} fill={colors.accent} />
          <AnimatedPath
            d="M14 25l7 7l13-15"
            stroke={colors.onAccent}
            strokeWidth={3.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            strokeDasharray={CHECK}
            animatedProps={checkProps}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center' },
  disc: { width: SIZE, height: SIZE, borderRadius: radius.pill },
});
