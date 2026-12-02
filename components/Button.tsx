import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, font, radius, shadowGlow, space } from '../lib/theme';
import { AppText } from './AppText';

/*
  The website's pill button (components.css `ad-btn`):
    primary   green fill, white text
    book      red fill, white text: booking buttons only («احجز موعد», «احجز موعدك», «أكّد الحجز», «مواعيدي»)
    ghost     green outline and text: secondary actions
    whatsapp  green fill, white text: the one WhatsApp action of a screen
    danger    red text on a hairline, never filled: a destructive action («ألغِ الموعد»)
  At least 48px tall. Disabled: say why in the label, don't only grey it out.
*/

export type ButtonVariant = 'primary' | 'book' | 'ghost' | 'whatsapp' | 'danger';

const LOOK: Record<ButtonVariant, { bg: string; pressedBg: string; fg: string; border: string; weight: 500 | 600 }> = {
  primary: { bg: colors.accent, pressedBg: colors.accentBright, fg: colors.onAccent, border: 'transparent', weight: 500 },
  book: { bg: colors.book, pressedBg: colors.bookBright, fg: colors.onBook, border: 'transparent', weight: 600 },
  ghost: { bg: 'transparent', pressedBg: colors.surface, fg: colors.accentInk, border: colors.accentInk, weight: 500 },
  whatsapp: { bg: colors.whatsapp, pressedBg: colors.accentBright, fg: colors.onWhatsapp, border: 'transparent', weight: 600 },
  danger: { bg: 'transparent', pressedBg: colors.saleSoft, fg: colors.sale, border: colors.line, weight: 500 },
};

export function Button({
  variant,
  onPress,
  children,
  icon,
  block,
  disabled,
  style,
  accessibilityLabel,
}: {
  variant: ButtonVariant;
  onPress: () => void;
  children: string;
  /** A 20px icon before the label. */
  icon?: ReactNode;
  /** Full width. */
  block?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const look = LOOK[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: pressed ? look.pressedBg : look.bg, borderColor: look.border },
        pressed && styles.pressed,
        pressed && (variant === 'primary' || variant === 'book') && shadowGlow,
        block && styles.block,
        disabled && styles.disabled,
        style,
      ]}
    >
      {icon ? <View style={styles.icon}>{icon}</View> : null}
      <AppText style={[styles.label, font(look.weight), { color: look.fg }]}>{children}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    minHeight: 48,
    paddingVertical: space[3],
    paddingHorizontal: space[6],
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  block: { alignSelf: 'stretch' },
  disabled: { opacity: 0.45 },
  icon: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 15, lineHeight: 20, textAlign: 'center' },
});
