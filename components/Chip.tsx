import { Pressable, StyleSheet } from 'react-native';
import { colors, font, radius, space, TOUCH } from '../lib/theme';
import { AppText } from './AppText';

/** The website's .ad-chip: a pill outlined in lineStrong; chosen (aria-pressed) = green fill, white text, never red. */
export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={({ pressed }) => [styles.chip, on && styles.on, pressed && styles.pressed]}
    >
      <AppText style={[styles.label, on && styles.labelOn]}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: TOUCH,
    justifyContent: 'center',
    paddingVertical: space[2],
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  on: { backgroundColor: colors.accent, borderColor: colors.accent },
  pressed: { transform: [{ scale: 0.97 }] },
  label: { ...font(500), fontSize: 14, lineHeight: 20 },
  labelOn: { color: colors.onAccent },
});
