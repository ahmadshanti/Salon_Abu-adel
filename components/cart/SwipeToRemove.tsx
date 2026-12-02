import { Trash2 } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { haptics } from '../../lib/haptics';
import { colors, motion, space, ui } from '../../lib/theme';
import { Text } from '../ui/Text';

/*
  A list row that a swipe removes, as iOS's lists in Arabic: the row moves toward the right and «احذف» shows at its
  left (the row's end), in red text on a soft red ground (never a red fill: red fills are for booking). A short swipe
  leaves «احذف» open (a tap removes); a long one, past half the row, removes at once. A tap on the open row closes it.
  Screen readers get «احذف» as the row's action instead of the swipe.
*/

const ACTION = space[24];
const OPEN_SPEED = 600;
const REMOVE_SPEED = 1600;

export function SwipeToRemove({ children, onRemove, label }: { children: ReactNode; onRemove: () => void; label: string }) {
  const x = useSharedValue(0);
  const start = useSharedValue(0);
  const width = useSharedValue(0);

  const remove = () => {
    haptics.light();
    onRemove();
  };

  const pan = usePanGesture({
    activeOffsetX: [-12, 12],
    failOffsetY: [-10, 10],
    onActivate: () => {
      'worklet';
      start.value = x.value;
    },
    onUpdate: (e) => {
      'worklet';
      x.value = Math.min(Math.max(0, start.value + e.translationX), width.value);
    },
    onDeactivate: (e) => {
      'worklet';
      if (x.value > width.value / 2 || e.velocityX > REMOVE_SPEED) {
        x.value = withTiming(width.value, { duration: motion.fast }, (done) => {
          if (done) scheduleOnRN(remove);
        });
      } else if (x.value > ACTION / 2 || e.velocityX > OPEN_SPEED) {
        x.value = withSpring(ACTION, motion.spring);
      } else {
        x.value = withSpring(0, motion.spring);
      }
    },
  });

  const row = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const action = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [0, ACTION * 0.6], [0, 1], Extrapolation.CLAMP),
    width: Math.max(ACTION, x.value),
  }));

  return (
    <View
      style={styles.root}
      onLayout={(e) => (width.value = e.nativeEvent.layout.width)}
      accessibilityActions={[{ name: 'delete', label: 'احذف' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && remove()}
    >
      <Animated.View style={[styles.action, action]}>
        <Pressable onPress={remove} accessibilityRole="button" accessibilityLabel={`احذف ${label}`} style={styles.actionButton}>
          <Trash2 size={18} color={colors.sale} strokeWidth={2.25} />
          <Text variant="footnote" weight={600} tone="destructive">
            احذف
          </Text>
        </Pressable>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[styles.row, row]}>
          <Pressable
            disabled={false}
            onPress={() => {
              if (x.value > 0) x.value = withSpring(0, motion.spring);
            }}
            accessible={false}
          >
            {children}
          </Pressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', backgroundColor: colors.saleSoft },
  action: { position: 'absolute', top: 0, bottom: 0, left: 0, alignItems: 'flex-start', justifyContent: 'center' },
  actionButton: { width: ACTION, height: '100%', alignItems: 'center', justifyContent: 'center', gap: space[1] },
  row: { backgroundColor: ui.card },
});
