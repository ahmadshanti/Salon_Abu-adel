import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { HapticKind } from '../../lib/haptics';
import { colors, layout, radius, space, TOUCH } from '../../lib/theme';
import { PressableScale } from './PressableScale';
import { Text, type TextTone } from './Text';

/*
  The app's buttons:
    primary    green fill: the main action of a screen
    book       red fill: booking actions only («احجز موعدك», «أكّد الحجز»)
    secondary  green outline on white: the second action
    plain      green text, no frame: a quiet action («نسيت كلمة المرور؟», «الكل»); `destructive` for red text
  Large is 50pt tall; small is 36pt with a 44pt touch area. Disabled dims and says why in the label.
*/

export type ButtonVariant = 'primary' | 'book' | 'secondary' | 'plain';

const LOOK: Record<ButtonVariant, { bg: string; border: string; tone: TextTone; spinner: string }> = {
  primary: { bg: colors.accent, border: colors.accent, tone: 'onAccent', spinner: colors.onAccent },
  book: { bg: colors.book, border: colors.book, tone: 'onBook', spinner: colors.onBook },
  secondary: { bg: colors.ground, border: colors.accentInk, tone: 'accent', spinner: colors.accentInk },
  plain: { bg: 'transparent', border: 'transparent', tone: 'accent', spinner: colors.accentInk },
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'large',
  icon,
  block,
  disabled,
  loading,
  destructive,
  haptic = 'light',
  accessibilityLabel,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: 'large' | 'small';
  /** A 20pt icon before the title (the tone's colour is up to the caller). */
  icon?: ReactNode;
  /** Full width. */
  block?: boolean;
  disabled?: boolean;
  /** A spinner before the title; the button stays pressable-disabled. */
  loading?: boolean;
  /** `plain` only: red text (deleting an account). */
  destructive?: boolean;
  haptic?: HapticKind;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const look = LOOK[variant];
  const small = size === 'small';
  const off = disabled || loading;
  return (
    <PressableScale
      onPress={onPress}
      disabled={off}
      haptic={haptic}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      hitSlop={small ? (TOUCH - layout.compact) / 2 : undefined}
      style={[
        styles.base,
        small ? styles.small : styles.large,
        variant === 'plain' && styles.plain,
        { backgroundColor: look.bg, borderColor: look.border },
        block && styles.block,
        disabled && !loading && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={look.spinner} />
      ) : icon ? (
        <View style={styles.icon}>{icon}</View>
      ) : null}
      <Text
        variant={small ? 'footnote' : 'headline'}
        weight={small ? 500 : 600}
        tone={destructive && variant === 'plain' ? 'destructive' : look.tone}
        align="center"
        numberOfLines={1}
      >
        {title}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    borderWidth: 1.5,
    borderRadius: radius.pill,
  },
  large: { minHeight: layout.button, paddingHorizontal: space[6] },
  small: { minHeight: layout.compact, paddingHorizontal: space[4] },
  plain: { paddingHorizontal: space[2], minHeight: TOUCH },
  block: { alignSelf: 'stretch' },
  disabled: { opacity: 0.4 },
  icon: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
});
