import { type ComponentRef, useEffect, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, font, radius, space, TOUCH } from '../../lib/theme';
import { AppText } from '../AppText';

export type Chip = { id: string | null; label: string; count: number };

/*
  The shelf's category chips (the website's CategoryChips, one row that scrolls sideways on a phone): «الكل» first,
  then every category with a product, each with its count. Exactly one is chosen: green fill, white text (never red);
  the others are outlined in lineStrong. The chosen one scrolls into view.
*/
export function CategoryChips({ chips, chosen, onChoose }: { chips: Chip[]; chosen: string | null; onChoose: (id: string | null) => void }) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef(new Map<string, { x: number; width: number }>());

  useEffect(() => {
    const at = offsets.current.get(chosen ?? 'all');
    if (at) scroller.current?.scrollTo({ x: Math.max(0, at.x - space[4]), animated: true });
  }, [chosen]);

  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist"
    >
      {chips.map((c) => {
        const on = c.id === chosen;
        return (
          <View key={c.id ?? 'all'} onLayout={(e) => offsets.current.set(c.id ?? 'all', e.nativeEvent.layout)}>
            <Pressable
              onPress={() => onChoose(c.id)}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
            >
              <AppText style={[styles.label, on && styles.labelOn]}>
                {c.label}
                <AppText style={[styles.count, on && styles.labelOn]}> {c.count}</AppText>
              </AppText>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: space[2], paddingHorizontal: space[4], paddingVertical: space[1] },
  chip: {
    minHeight: TOUCH,
    justifyContent: 'center',
    paddingVertical: space[2],
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  pressed: { transform: [{ scale: 0.97 }] },
  label: { ...font(500), fontSize: 14, lineHeight: 20 },
  labelOn: { color: colors.onAccent },
  count: { ...font(500), fontSize: 14, color: colors.inkMuted },
});
