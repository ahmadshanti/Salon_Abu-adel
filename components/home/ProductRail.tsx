import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { countdownLine } from '../../lib/campaign';
import type { Rail } from '../../lib/home-rails';
import type { CampaignWindow, Category } from '../../lib/queries';
import { colors, layout, radius, space, text } from '../../lib/theme';
import { ProductCard } from '../products/ProductCard';
import { useScreenMargin } from '../ui/Screen';
import { Skeleton } from '../ui/Skeleton';
import { Text } from '../ui/Text';
import { SectionHeader } from './SectionHeader';

/*
  One of الرئيسية's rows of cards («خصومات», «وصل حديثاً»; the website's HomeRail): the title with its count and «الكل»
  (المنتجات with the same filter), then the cards sideways, about two and a third on a phone, snapping, each with its
  category's name above it. Nothing when the row is empty.
*/
export function ProductRail({
  title,
  rail,
  categories,
  onAll,
}: {
  title: string;
  rail: Rail;
  categories: Category[];
  onAll: () => void;
}) {
  if (rail.items.length === 0) return null;
  return (
    <View style={styles.section}>
      <SectionHeader title={title} count={rail.total} onAll={onAll} />
      <RailCards rail={rail} categories={categories} />
    </View>
  );
}

/**
 * The running campaign's row, above «خصومات» (the website's CampaignRail): on the dark media ground, the campaign's
 * name, a countdown that ticks each second («بتخلص بعد …», or «بتبلّش بعد …» when it starts within 48 hours), the
 * count, its cards and «الكل». It leaves at the campaign's end.
 */
export function CampaignRail({
  campaign,
  rail,
  categories,
  onAll,
}: {
  campaign: CampaignWindow;
  rail: Rail;
  categories: Category[];
  onAll: () => void;
}) {
  const margin = useScreenMargin();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const t = Date.now();
      setNow(t);
      timer = setTimeout(tick, 1000 - (t % 1000) + 10);
    };
    tick();
    return () => clearTimeout(timer);
  }, []);

  if (rail.items.length === 0 || now >= Date.parse(campaign.ends_at)) return null;
  return (
    <View style={styles.campaign}>
      <View style={{ paddingHorizontal: margin }}>
        <SectionHeader title={campaign.name_ar} count={rail.total} onAll={onAll} inset={false} onBand />
        <Text variant="callout" weight={500} tone="onAccent" tabular accessibilityRole="timer" style={styles.countdown}>
          {countdownLine(campaign, now)}
        </Text>
      </View>
      <RailCards rail={rail} categories={categories} onDark />
    </View>
  );
}

/**
 * A card's width (about 2.3 in view: two whole ones and the edge of the next, so the row says it scrolls) and its
 * height, fixed: the 4:5 photo and room for a two-line name, so a row is the same height loading and loaded.
 */
function useCardSize() {
  const margin = useScreenMargin();
  const { width } = useWindowDimensions();
  const card = Math.floor((width - margin - layout.cardGap * 2) / 2.3);
  return { card, height: Math.round(card * 1.25) + CARD_BODY };
}
/** The card's text under its photo (ProductCard): the price, two lines of name, the size and the cart square. */
const CARD_BODY = 140;

/** A row's skeleton: the same title, cards of the same size. */
export function ProductRailSkeleton({ title }: { title: string }) {
  const margin = useScreenMargin();
  const { card, height } = useCardSize();
  return (
    <View style={styles.section}>
      <SectionHeader title={title} />
      <View style={[styles.row, styles.skeletonRow, { paddingHorizontal: margin }]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.cell, { width: card }]}>
            <View style={styles.captionLine}>
              <Skeleton width="40%" height={text.caption.fontSize} />
            </View>
            <Skeleton width={card} height={height} style={styles.skeletonCard} />
          </View>
        ))}
      </View>
    </View>
  );
}

function RailCards({ rail, categories, onDark }: { rail: Rail; categories: Category[]; onDark?: boolean }) {
  const margin = useScreenMargin();
  const { card, height } = useCardSize();
  const nameById = new Map(categories.map((c) => [c.id, c.name_ar]));
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToInterval={card + layout.cardGap}
      decelerationRate="fast"
      contentContainerStyle={[styles.row, { paddingHorizontal: margin }]}
    >
      {rail.items.map((p) => (
        <View key={p.id} style={[styles.cell, { width: card }]}>
          <Text variant="caption" tone={onDark ? 'onAccent' : 'muted'} numberOfLines={1} importantForAccessibility="no">
            {nameById.get(p.category_id) ?? ' '}
          </Text>
          <View style={{ height }}>
            <ProductCard product={p} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[1] },
  campaign: { gap: space[2], paddingVertical: space[6], backgroundColor: colors.media },
  countdown: { opacity: 0.85 },
  row: { gap: layout.cardGap, paddingVertical: space[1] },
  cell: { gap: space[1] },
  skeletonRow: { flexDirection: 'row', overflow: 'hidden' },
  captionLine: { height: text.caption.lineHeight, justifyContent: 'center' },
  skeletonCard: { borderRadius: radius.md, marginVertical: 0 },
});
