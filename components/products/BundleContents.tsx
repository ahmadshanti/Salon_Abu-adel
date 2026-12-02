import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { formatPrice } from '../../lib/format';
import type { BundleLine } from '../../lib/queries';
import { colors, font, radius, space } from '../../lib/theme';
import { AppText } from '../AppText';

/** What a gift bundle holds, what the pieces cost on their own, and the saving («توفّر ₪ 40»): the website's BundleContents. */
export function BundleContents({ lines, bundlePrice }: { lines: BundleLine[]; bundlePrice: number }) {
  if (lines.length === 0) return null;
  const separate = lines.reduce((sum, l) => sum + l.qty * l.unit_price_ils, 0);
  const saving = separate - bundlePrice;
  return (
    <View style={styles.box} accessibilityLabel="محتوى البكجة">
      <AppText style={styles.title} accessibilityRole="header">
        في البكجة
      </AppText>
      {lines.map((l, i) => {
        const name = l.label_ar ? `${l.name_ar} ${l.label_ar}` : l.name_ar;
        const slug = l.slug;
        return (
          <View key={i} style={styles.line}>
            <AppText
              style={[styles.text, slug && styles.link]}
              onPress={slug ? () => router.push({ pathname: '/product/[slug]', params: { slug } }) : undefined}
              accessibilityRole={slug ? 'link' : undefined}
            >
              {l.qty > 1 ? `${l.qty} × ` : ''}
              {name}
            </AppText>
            <AppText style={styles.text}>{formatPrice(l.qty * l.unit_price_ils)}</AppText>
          </View>
        );
      })}
      <View style={styles.line}>
        <AppText style={[styles.text, styles.muted]}>قيمتها منفصلة</AppText>
        <AppText style={[styles.text, styles.muted, styles.struck]}>{formatPrice(separate)}</AppText>
      </View>
      {saving > 0 && <AppText style={styles.saving}>توفّر {formatPrice(saving)}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space[2],
    padding: space[4],
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceSunk,
  },
  title: { ...font(600), fontSize: 15, lineHeight: 22 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: space[4] },
  text: { fontSize: 15, lineHeight: 22, flexShrink: 1 },
  link: { color: colors.accentInk, textDecorationLine: 'underline' },
  muted: { color: colors.inkMuted },
  struck: { textDecorationLine: 'line-through' },
  saving: { ...font(600), fontSize: 15, lineHeight: 22, color: colors.accentInk },
});
