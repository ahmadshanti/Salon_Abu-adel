import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { haptics } from '../../lib/haptics';
import { colors, layout, motion, radius, shadowCard, ui } from '../../lib/theme';
import { Text } from './Text';

/*
  iOS's segmented control in the brand: a sunk track, a white thumb that slides to the chosen segment on a spring
  (a fade with Reduce Motion), a selection haptic. Equal segments.

  The thumb follows the measured layout, never a computed side: each segment's x and width (onLayout, physical
  pixels) and the thumb's own resting x, so the slide is just the difference. That holds in RTL and LTR, with
  iOS's forced RTL (which swaps left/right insets but never translateX) and on the web. The track clips, so the
  thumb can never cover what sits beside the control.
*/

const PAD = 2;

type Box = { x: number; width: number };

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
  const index = options.findIndex((o) => o.value === value);
  const [boxes, setBoxes] = useState<(Box | undefined)[]>([]);
  const [rest, setRest] = useState<number | null>(null);
  const x = useSharedValue(0);
  const shown = useSharedValue(0);
  const placed = useSharedValue(false);

  const target = index >= 0 ? boxes[index] : undefined;
  const width = boxes.find(Boolean)?.width ?? 0;

  useEffect(() => {
    if (index < 0) {
      shown.value = withTiming(0, { duration: motion.fast });
      return;
    }
    if (!target || rest === null) return;
    const to = target.x - rest;
    // The first placement (and Reduce Motion) jumps; after that it slides.
    x.value = reduce || !placed.value ? to : withSpring(to, motion.spring);
    shown.value = placed.value ? withTiming(1, { duration: motion.fast }) : 1;
    placed.value = true;
  }, [index, target, rest, reduce, x, shown, placed]);

  const thumb = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x.value }] }));

  const measure = (i: number) => (e: { nativeEvent: { layout: Box } }) => {
    const { x: bx, width: bw } = e.nativeEvent.layout;
    setBoxes((prev) => {
      const old = prev[i];
      if (old && old.x === bx && old.width === bw) return prev;
      const next = prev.slice();
      next[i] = { x: bx, width: bw };
      return next;
    });
  };

  return (
    <View
      style={[styles.track, ltr && styles.ltr]}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
    >
      {width > 0 && (
        <Animated.View
          pointerEvents="none"
          onLayout={(e) => setRest(e.nativeEvent.layout.x)}
          style={[styles.thumb, { width }, thumb]}
        />
      )}
      {options.map((o, i) => {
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
            onLayout={measure(i)}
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
    overflow: 'hidden',
  },
  // Left to right inside a right-to-left screen: the row reversed (the `direction` style is iOS-only).
  ltr: { flexDirection: 'row-reverse' },
  thumb: {
    position: 'absolute',
    start: PAD,
    top: PAD,
    bottom: PAD,
    borderRadius: radius.md - PAD,
    backgroundColor: colors.ground,
    ...shadowCard,
  },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: layout.compact },
});
