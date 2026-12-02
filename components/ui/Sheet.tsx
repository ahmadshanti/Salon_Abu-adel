import { X } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { colors, hairline, layout, motion, radius, space, TOUCH, ui } from '../../lib/theme';
import { PressableScale } from './PressableScale';
import { useScreenMargin } from './Screen';
import { Text } from './Text';

/*
  A bottom sheet for a short task: it rises over a dimmed screen on a spring, with a grabber; dragging the grabber or
  the title down (or tapping the dimmed screen, or ×) closes it. The content scrolls inside it; `footer` stays pinned
  at its bottom, above the home indicator and the keyboard. With Reduce Motion it fades instead of sliding.
*/

const CLOSE_DRAG = 120;
const CLOSE_SPEED = 900;

export function Sheet({
  visible,
  onClose,
  title,
  children,
  footer,
  dismissible = true,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** false while something is being sent: no drag, no backdrop tap, no ×. */
  dismissible?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const margin = useScreenMargin();
  const { height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const y = useSharedValue(height);
  const shown = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      shown.value = withTiming(1, { duration: motion.normal });
      y.value = reduce ? 0 : withSpring(0, motion.spring);
      return;
    }
    if (!mounted) return;
    const done = (finished?: boolean) => {
      'worklet';
      if (finished) scheduleOnRN(setMounted, false);
    };
    shown.value = withTiming(0, { duration: motion.normal }, done);
    if (!reduce) y.value = withTiming(height, { duration: motion.normal });
  }, [visible, mounted, reduce, height, y, shown]);

  const drag = usePanGesture({
    enabled: dismissible,
    activeOffsetY: 8,
    onUpdate: (e) => {
      'worklet';
      y.value = Math.max(0, e.translationY);
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > CLOSE_DRAG || e.velocityY > CLOSE_SPEED) scheduleOnRN(onClose);
      else y.value = withSpring(0, motion.spring);
    },
  });

  const backdrop = useAnimatedStyle(() => ({ opacity: shown.value * 0.4 }));
  const panel = useAnimatedStyle(() => ({ opacity: reduce ? shown.value : 1, transform: [{ translateY: y.value }] }));

  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={dismissible ? onClose : () => undefined}>
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.scrim, backdrop]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={dismissible ? onClose : undefined} accessibilityLabel="إغلاق" />
        </Animated.View>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.end} pointerEvents="box-none">
          <Animated.View style={[styles.panel, { maxHeight: height - insets.top - space[3] }, panel]} accessibilityViewIsModal>
            <GestureDetector gesture={drag}>
              <View style={[styles.head, { paddingHorizontal: margin }]}>
                <View style={styles.grabber} />
                {(title || dismissible) && (
                  <View style={styles.titleRow}>
                    <Text variant="headline" style={styles.title} numberOfLines={1} accessibilityRole="header">
                      {title ?? ''}
                    </Text>
                    {dismissible && (
                      <PressableScale onPress={onClose} accessibilityRole="button" accessibilityLabel="إغلاق" style={styles.close}>
                        <View style={styles.closeDisc}>
                          <X size={16} color={colors.inkMuted} strokeWidth={2.5} />
                        </View>
                      </PressableScale>
                    )}
                  </View>
                )}
              </View>
            </GestureDetector>
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={[styles.content, { paddingHorizontal: margin, paddingBottom: footer ? space[4] : insets.bottom + space[6] }]}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
            {footer && (
              <View style={[styles.footer, { paddingHorizontal: margin, paddingBottom: insets.bottom + space[3] }]}>{footer}</View>
            )}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // Right to left inside the modal too (on the web a modal sits outside the app's root).
  root: { flex: 1, direction: 'rtl' },
  scrim: { backgroundColor: colors.scrim },
  end: { flex: 1, justifyContent: 'flex-end' },
  panel: {
    backgroundColor: ui.card,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    overflow: 'hidden',
  },
  head: { paddingTop: space[2], paddingBottom: space[2] },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: radius.pill, backgroundColor: colors.lineStrong, marginBottom: space[2] },
  titleRow: { flexDirection: 'row', alignItems: 'center', minHeight: TOUCH },
  title: { flex: 1 },
  close: { width: TOUCH, height: TOUCH, alignItems: 'flex-end', justifyContent: 'center', marginEnd: -space[2] },
  closeDisc: { width: layout.closeDisc, height: layout.closeDisc, borderRadius: radius.pill, backgroundColor: ui.fill, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0 },
  content: { gap: layout.cardGap, paddingTop: space[1] },
  footer: { gap: space[2], paddingTop: space[3], borderTopWidth: hairline, borderTopColor: ui.separator, backgroundColor: ui.card },
});
