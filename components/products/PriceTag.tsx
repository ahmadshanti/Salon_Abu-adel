import { StyleSheet, View } from 'react-native';
import { discountPct, formatPrice } from '../../lib/format';
import { colors, radius, space, text } from '../../lib/theme';
import { Text } from '../ui/Text';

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
        <Text variant="title" weight={700} tone="accent" tabular style={styles.stageNow}>
          {from && (
            <Text variant="caption" weight={500} tone="accent" style={styles.shekel}>
              من{' '}
            </Text>
          )}
          <Text variant="caption" weight={500} tone="accent" style={styles.shekel}>
            ₪
          </Text>{' '}
          {price}
        </Text>
        {was && (
          <Text variant="footnote" tone="muted" tabular style={styles.struck}>
            {formatPrice(was)}
          </Text>
        )}
      </View>
    );
  }

  if (variant === 'line') {
    return (
      <View style={styles.line} accessible accessibilityLabel={spoken}>
        {was && (
          <Text variant="caption" tone="muted" tabular style={styles.struck}>
            {formatPrice(was)}
          </Text>
        )}
        <Text variant="callout" weight={600} tabular tone={struck ? 'muted' : 'ink'} style={struck && styles.struck}>
          {formatPrice(price)}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.tag} accessible accessibilityLabel={spoken}>
      {(was || off) && (
        <View style={styles.wasRow}>
          {was && (
            <Text variant="footnote" tone="muted" tabular style={styles.struck}>
              {formatPrice(was)}
            </Text>
          )}
          {off && (
            <View style={styles.badge}>
              <Text variant="caption" weight={600} style={styles.badgeText}>{`${from && !was ? 'حتى ' : ''}‎-${off}%`}</Text>
            </View>
          )}
        </View>
      )}
      <Text variant="title" tabular>
        {`${from ? 'من ' : ''}${formatPrice(price)}`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { flexDirection: 'row', alignItems: 'baseline', gap: space[2], flexWrap: 'wrap' },
  // The card's price keeps its tight line, so the card's text part (CARD_BODY) stays the same height.
  stageNow: { lineHeight: text.body.lineHeight },
  shekel: { opacity: 0.8 },
  struck: { textDecorationLine: 'line-through' },
  tag: { gap: 2, alignItems: 'flex-start' },
  wasRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  badge: { backgroundColor: colors.ribbonNew, borderRadius: radius.pill, paddingHorizontal: space[2] },
  badgeText: { color: colors.onRibbon },
  line: { gap: 2, alignItems: 'flex-end', minWidth: 64 },
});
