import { CircleAlert, CircleCheck, Info } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../../lib/haptics';
import { colors, layout, radius, shadowCard, space, ui } from '../../lib/theme';
import { Text } from './Text';

/*
  A short note at the top of the screen («أُضيف للطلب», «حُفظت بياناتك»): it drops in under the status bar, stays
  about 2.5 seconds (longer for longer words), and goes; a tap dismisses it. A success plays the success haptic, an
  error the warning haptic. Screen readers hear it. One at a time: a new one replaces the old.
  Call showToast() from anywhere; <ToastHost /> sits once in the root layout.
*/

export type ToastTone = 'success' | 'error' | 'info';
type Toast = { id: number; message: string; tone: ToastTone };

let push: ((t: Toast) => void) | null = null;
let next = 1;

export function showToast(message: string, tone: ToastTone = 'success') {
  if (tone === 'success') haptics.success();
  if (tone === 'error') haptics.warning();
  AccessibilityInfo.announceForAccessibility(message);
  push?.({ id: next++, message, tone });
}

const ICON = { success: CircleCheck, error: CircleAlert, info: Info } as const;
const TINT: Record<ToastTone, string> = { success: colors.accentInk, error: colors.oud, info: colors.inkMuted };

export function ToastHost() {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    push = (t) => {
      setToast(t);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setToast(null), Math.min(5000, 2000 + t.message.length * 40));
    };
    return () => {
      push = null;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  if (!toast) return null;
  const Icon = ICON[toast.tone];
  return (
    <View pointerEvents="box-none" style={[styles.layer, { top: insets.top + space[2] }]}>
      <Animated.View
        key={toast.id}
        entering={FadeInUp.springify().damping(22).reduceMotion(ReduceMotion.System)}
        exiting={FadeOutUp.duration(200).reduceMotion(ReduceMotion.System)}
      >
        <Pressable onPress={() => setToast(null)} accessibilityRole="alert" style={styles.toast}>
          <Icon size={20} color={TINT[toast.tone]} strokeWidth={2.25} />
          <Text variant="callout" weight={500} style={styles.text}>
            {toast.message}
          </Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: layout.margin, right: layout.margin, alignItems: 'center', zIndex: 100 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: 48,
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    backgroundColor: ui.card,
    ...shadowCard,
    shadowOpacity: 0.12,
    shadowRadius: 16,
  },
  text: { flexShrink: 1 },
});
