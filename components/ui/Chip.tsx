import { StyleSheet } from 'react-native';
import { colors, hairline, layout, radius, space, TOUCH, ui } from '../../lib/theme';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

/**
 * A choice pill: white with a hairline, chosen = green fill and white text (never red). 36pt tall with a 44pt touch
 * area; a selection haptic on each choice.
 */
export function Chip({
  label,
  selected,
  onPress,
  disabled,
  accessibilityLabel,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      haptic="selection"
      hitSlop={(TOUCH - layout.compact) / 2}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled: !!disabled }}
      style={[styles.chip, selected && styles.on, disabled && styles.off]}
    >
      <Text variant="callout" weight={500} tone={selected ? 'onAccent' : 'ink'} align="center" numberOfLines={1} tabular>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: layout.compact,
    justifyContent: 'center',
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    borderWidth: hairline,
    borderColor: colors.lineStrong,
    backgroundColor: ui.card,
  },
  on: { backgroundColor: colors.accent, borderColor: colors.accent },
  off: { opacity: 0.4 },
});
