import { forwardRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, type PressableProps, type StyleProp, type View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { haptics, type HapticKind } from '../../lib/haptics';
import { motion } from '../../lib/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Played on press (not on press-in). */
  haptic?: HapticKind;
  /** How far it shrinks while pressed; 1 for opacity only (a large card). */
  scaleTo?: number;
};

/**
 * Every tappable in the app: shrinks to 0.97 and dims a little while pressed, on a quick spring. With Reduce Motion
 * only the dimming stays. Disabled: no feedback, no haptic.
 */
export const PressableScale = forwardRef<ComponentRef<typeof View>, PressableScaleProps>(function PressableScale(
  { style, haptic, scaleTo = motion.pressScale, onPressIn, onPressOut, onPress, disabled, ...props },
  ref,
) {
  const reduce = useReducedMotion();
  const pressed = useSharedValue(0);
  // The caller's own opacity (a disabled look) stays: the press dims from it, never over it.
  const base = StyleSheet.flatten(style)?.opacity ?? 1;

  const animated = useAnimatedStyle(() => ({
    opacity: base * (1 - pressed.value * (1 - motion.pressOpacity)),
    transform: [{ scale: reduce ? 1 : 1 - pressed.value * (1 - scaleTo) }],
  }));

  return (
    <AnimatedPressable
      ref={ref}
      {...props}
      disabled={disabled}
      onPressIn={(e) => {
        pressed.value = withSpring(1, motion.press);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.value = withTiming(0, { duration: motion.fast });
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) haptics[haptic]();
        onPress?.(e);
      }}
      style={[style, animated]}
    />
  );
});
