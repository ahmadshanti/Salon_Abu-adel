import { StyleSheet, View } from 'react-native';
import { discountPct, formatPrice } from '../../lib/format';
import { colors, font, radius, space } from '../../lib/theme';
import { AppText } from '../AppText';

/*
  The website's PriceTag. "stage": the card's price on its light stage, bold green, the ₪ smaller and lighter, the old
  price struck beside it (--ink-muted, never red); the discount itself is the card's ribbon. "default": the product
  page's, the old price struck with a small «‎-25%» badge above the price. A screen reader hears one sentence.
*/
export function PriceTag({
  price,
  compareAt,
  from,
  pct,
  variant = 'default',
  struck,
}: {
  price: number;
  compareAt?: number | null;
  /** «من ₪ 25»: the lowest of several prices. */
  from?: boolean;
  pct?: number | null;
  /** "line": a cart line's total at the line's size, the old total small above it, no badge. */
  variant?: 'default' | 'stage' | 'line';
  /** "line" only: a line that ran out (struck through, muted). */
  struck?: boolean;
}) {
  const was = compareAt != null && compareAt > price ? compareAt : null;
  const off = pct ?? (was ? discountPct(price, was) : null);
  const spoken = was
    ? `السعر قبل الخصم ${was} شيكل، الآن ${from ? 'من ' : ''}${price}`
    : `${from ? 'من ' : ''}${price} شيكل${off ? `، خصم حتى ${off}٪` : ''}`;

  if (variant === 'stage') {
    return (
      <View style={styles.stage} accessible accessibilityLabel={spoken}>
        <AppText style={styles.stageNow}>
          {from && <AppText style={styles.shekel}>من </AppText>}
          <AppText style={styles.shekel}>₪</AppText> {price}
        </AppText>
        {was && <AppText style={styles.stageWas}>{formatPrice(was)}</AppText>}
      </View>
    );
  }

  if (variant === 'line') {
    return (
      <View style={styles.line} accessible accessibilityLabel={spoken}>
        {was && <AppText style={styles.lineWas}>{formatPrice(was)}</AppText>}
        <AppText style={[styles.linePrice, struck && styles.lineStruck]}>{formatPrice(price)}</AppText>
      </View>
    );
  }

  return (
    <View style={styles.tag} accessible accessibilityLabel={spoken}>
      {(was || off) && (
        <View style={styles.wasRow}>
          {was && <AppText style={styles.was}>{formatPrice(was)}</AppText>}
          {off && (
            <View style={styles.badge}>
              <AppText style={styles.badgeText}>{`${from && !was ? 'حتى ' : ''}‎-${off}%`}</AppText>
            </View>
          )}
        </View>
      )}
      <AppText style={styles.price}>{`${from ? 'من ' : ''}${formatPrice(price)}`}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flexDirection: 'row', alignItems: 'baseline', gap: space[2], flexWrap: 'wrap' },
  stageNow: { ...font(700), fontSize: 20, lineHeight: 24, color: colors.accentInk },
  shekel: { ...font(500), fontSize: 12, color: colors.accentInk, opacity: 0.8 },
  stageWas: { fontSize: 13, lineHeight: 18, color: colors.inkMuted, textDecorationLine: 'line-through' },
  tag: { gap: 2, alignItems: 'flex-start' },
  wasRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  was: { fontSize: 14, lineHeight: 20, color: colors.inkMuted, textDecorationLine: 'line-through' },
  badge: { backgroundColor: colors.ribbonNew, borderRadius: radius.pill, paddingHorizontal: space[2] },
  badgeText: { ...font(600), fontSize: 12, lineHeight: 18, color: colors.onRibbon },
  price: { ...font(600), fontSize: 22, lineHeight: 22 * 1.2, color: colors.ink },
  line: { gap: 2, alignItems: 'flex-end', minWidth: 64 },
  lineWas: { fontSize: 12, lineHeight: 16, color: colors.inkMuted, textDecorationLine: 'line-through' },
  linePrice: { ...font(600), fontSize: 15, lineHeight: 18, color: colors.ink },
  lineStruck: { color: colors.inkMuted, textDecorationLine: 'line-through' },
});
