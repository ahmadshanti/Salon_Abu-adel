import { Pressable, StyleSheet, View } from 'react-native';
import type { ProductOption, Variant } from '../../lib/queries';
import { colors, font, radius, space, TOUCH } from '../../lib/theme';
import { AppText } from '../AppText';

/* The website's VariantPicker (src/components/VariantPicker.tsx), the same choosing rules. */

const has = (v: Variant, valueId: string | undefined) => !!valueId && v.option_value_ids.includes(valueId);

/** Value chosen for each option in a variant. */
function valuesOf(options: ProductOption[], v: Variant) {
  return new Map(options.map((o) => [o.id, o.values.find((x) => has(v, x.id))?.id]));
}

/**
 * Picks the variant for a tap on `valueId`: the exact combination if it is in stock, otherwise the in-stock variant
 * with that value that keeps most of the other choices.
 */
export function resolveVariant(options: ProductOption[], variants: Variant[], current: Variant, optionId: string, valueId: string) {
  const want = valuesOf(options, current);
  want.set(optionId, valueId);
  const exact = variants.find((v) => options.every((o) => has(v, want.get(o.id))));
  if (exact && exact.stock_state !== 'out') return exact;
  const score = (v: Variant) => options.filter((o) => has(v, want.get(o.id))).length;
  const inStock = variants.filter((v) => has(v, valueId) && v.stock_state !== 'out').sort((a, b) => score(b) - score(a));
  return inStock[0] ?? exact ?? variants.find((v) => has(v, valueId)) ?? current;
}

/**
 * One group per option: sizes and text as chips, colours as a swatch with the colour's name beside it (never colour
 * alone). A value is unavailable (struck through, not selectable) when no in-stock variant has it with the other
 * current choices; values no active variant uses are not shown.
 */
export function VariantPicker({
  options,
  variants,
  selected,
  onSelect,
}: {
  options: ProductOption[];
  variants: Variant[];
  selected: Variant;
  onSelect: (variant: Variant) => void;
}) {
  const current = valuesOf(options, selected);
  return (
    <View style={styles.picker}>
      {options.map((o) => {
        const values = o.values.filter((x) => variants.some((v) => has(v, x.id)));
        const chosen = values.find((x) => x.id === current.get(o.id));
        return (
          <View key={o.id} accessibilityRole="radiogroup" accessibilityLabel={o.name_ar}>
            <AppText style={styles.legend}>
              {o.name_ar}
              {chosen && <AppText style={styles.chosen}>: {chosen.label_ar}</AppText>}
            </AppText>
            <View style={styles.values}>
              {values.map((x) => {
                const available = variants.some(
                  (v) =>
                    v.stock_state !== 'out' &&
                    has(v, x.id) &&
                    options.every((other) => other.id === o.id || has(v, current.get(other.id))),
                );
                const checked = x.id === current.get(o.id);
                const color = o.kind === 'color' && x.hex;
                return (
                  <Pressable
                    key={x.id}
                    disabled={!available && !checked}
                    onPress={() => onSelect(resolveVariant(options, variants, selected, o.id, x.id))}
                    accessibilityRole="radio"
                    accessibilityState={{ checked, disabled: !available && !checked }}
                    accessibilityLabel={`${x.label_ar}${available ? '' : '، نفدت الكمية'}`}
                    style={[
                      color ? styles.swatch : styles.chip,
                      checked && (color ? styles.swatchOn : styles.chipOn),
                      !available && styles.out,
                    ]}
                  >
                    {color ? <View style={[styles.dot, { backgroundColor: x.hex! }]} /> : null}
                    <AppText
                      style={[styles.label, checked && !color && styles.labelOn, !available && styles.struck]}
                    >
                      {x.label_ar}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: space[4] },
  legend: { ...font(500), fontSize: 14, lineHeight: 21, marginBottom: space[2] },
  chosen: { ...font(400), fontSize: 14, color: colors.inkMuted },
  values: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: {
    minHeight: TOUCH,
    justifyContent: 'center',
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  swatch: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingStart: space[2],
    paddingEnd: space[4],
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.lineStrong,
  },
  swatchOn: { borderColor: colors.accentInk, borderWidth: 2 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: colors.lineStrong },
  label: { ...font(500), fontSize: 14, lineHeight: 20 },
  labelOn: { color: colors.onAccent },
  out: { opacity: 0.45 },
  struck: { textDecorationLine: 'line-through' },
});
