import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { hairline, layout, radius, shadowCard, ui } from '../../lib/theme';
import { PressableScale } from './PressableScale';

/**
 * A white card on the off-white ground, radius 12, padding 16: a hairline border, or (`elevated`) a soft shadow
 * instead, never both. With `onPress` it is one tappable (dims on press, no shrink: it is large).
 */
export function Card({
  children,
  elevated,
  padded = true,
  onPress,
  accessibilityLabel,
  style,
}: {
  children: ReactNode;
  elevated?: boolean;
  padded?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const look = [styles.card, elevated ? shadowCard : styles.border, padded && styles.padded, style];
  if (!onPress) return <View style={look}>{children}</View>;
  return (
    <PressableScale onPress={onPress} haptic="light" scaleTo={0.985} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={look}>
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: ui.card, borderRadius: radius.md },
  border: { borderWidth: hairline, borderColor: ui.separator },
  padded: { padding: layout.cardPadding },
});
