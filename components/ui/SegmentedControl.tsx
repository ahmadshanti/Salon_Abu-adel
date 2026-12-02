import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { colors, layout, motion, radius, shadowCard, ui } from '../../lib/theme';
import { Text } from './Text';

/*
  iOS's segmented control in the brand: a sunk track, a white thumb that slides to the chosen segment on a spring
  (a fade with Reduce Motion), a selection haptic. Equal segments. The app is always right to left, so the first
  option sits at the right and the thumb moves left (negative x) as the index grows.
*/

const PAD = 2;

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  ltr,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  accessibilityLabel?: string;
  /** Laid out left to right (the phone prefix next to a number). */
  ltr?: boolean;
}) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = options.findIndex((o) => o.value === value);
  const segment = width > 0 ? (width - PAD * 2) / options.length : 0;
  const x = useSharedValue(0);
  const shown = useSharedValue(index >= 0 ? 1 : 0);

  useEffect(() => {
    if (segment === 0) return;
    const to = (ltr ? 1 : -1) * Math.max(index, 0) * segment;
    x.value = reduce || shown.value === 0 ? to : withSpring(to, motion.spring);
    shown.value = withTiming(index >= 0 ? 1 : 0, { duration: motion.fast });
  }, [index, segment, ltr, reduce, x, shown]);

  const thumb = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x.value }] }));

  return (
    <View
      style={[styles.track, ltr && styles.ltr]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
    >
      {segment > 0 && <Animated.View style={[styles.thumb, ltr ? { left: PAD } : { right: PAD }, { width: segment }, thumb]} />}
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => {
              if (on) return;
              haptics.selection();
              onChange(o.value);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            style={styles.segment}
          >
            <Text variant="callout" weight={on ? 600 : 500} tone={on ? 'ink' : 'muted'} align="center" numberOfLines={1} tabular ltr={ltr}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    minHeight: layout.compact + PAD * 2,
    padding: PAD,
    borderRadius: radius.md,
    backgroundColor: ui.fill,
  },
  // Left to right inside a right-to-left screen: the row reversed (the `direction` style is iOS-only).
  ltr: { flexDirection: 'row-reverse' },
  thumb: {
    position: 'absolute',
    top: PAD,
    bottom: PAD,
    borderRadius: radius.md - PAD,
    backgroundColor: colors.ground,
    ...shadowCard,
  },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: layout.compact },
});
