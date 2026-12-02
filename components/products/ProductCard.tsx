import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { joinAnd, productImageSrc, ribbonOf } from '../../lib/format';
import type { ProductCard as Card } from '../../lib/queries';
import { colors, layout, radius, space, stageMultiply, text, TOUCH } from '../../lib/theme';
import { BrandMark } from '../brand/BrandMark';
import { AddToOrderButton, roundButton } from '../cart/AddToOrderButton';
import { PressableScale } from '../ui/PressableScale';
import { Skeleton } from '../ui/Skeleton';
import { Text } from '../ui/Text';
import { PriceTag } from './PriceTag';
import { WishlistHeart } from './WishlistHeart';

/*
  The product card (the website's SealStage, size "md"), one surface in `stage` with rounded corners, the same on the
  shelf and in الرئيسية's rows:
  - the photo: 4:5, the product at about 80% (contained) and blended into the stage (stageMultiply) so a white photo
    ground disappears; out of stock dims the photo only. The ribbon across the top corner at the start: «‎-X%» or
    «جديد» (the discount wins). The heart at the other top corner (WishlistHeart);
  - the price (bold green, ₪ smaller, the old price struck beside it), the name (two lines at most);
  - at the bottom the size («100 مل») and the round green add button: it adds the product's one variant; a product
    with options opens its page (the choice is made there); out of stock: dimmed, «نفدت الكمية».
  Its text part sizes to its content (no fixed height, nothing clipped); cards side by side are made equal by their
  row. Only the photo stage clips (the ribbon across its corner).
*/

/**
 * The usual height of the text under the photo (the price's line, two lines of name, the size and the round button,
 * with styles.body's gaps and padding). Only for skeletons of a whole card (the home rails); a real card sizes to its
 * content, and cards side by side are made equal by their row (stretch), never by a fixed height.
 */
export const CARD_BODY_ESTIMATE =
  space[1] + text.price.lineHeight + space[1] + text.callout.lineHeight * 2 + space[1] + layout.compact + space[3];

export const ProductCard = memo(function ProductCard({ product }: { product: Card }) {
  const out = product.stock_state === 'out';
  const src = productImageSrc(product.image_path, 'sm');
  const ribbon = ribbonOf(product, product.is_new);
  const v = product.only_variant;
  const open = () => router.push({ pathname: '/product/[slug]', params: { slug: product.slug } });

  return (
    <PressableScale onPress={open} scaleTo={0.98} style={styles.card} accessibilityRole="link" accessibilityLabel={product.name_ar}>
      <View style={styles.photo}>
        <View style={[styles.frame, src && styles.frameWhite]}>
          {src ? (
            <>
              <Image
                source={src}
                style={[StyleSheet.absoluteFill, out && styles.outPhoto]}
                contentFit="contain"
                transition={150}
                cachePolicy="memory-disk"
                accessibilityLabel={`${product.name_ar} من صالون عدلي`}
              />
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.multiply]} />
            </>
          ) : (
            <View style={styles.empty}>
              <BrandMark kind="seal" tone="mono" color={colors.lineStrong} width={56} />
            </View>
          )}
        </View>
        {ribbon && (
          <View pointerEvents="none" style={[styles.ribbon, ribbon.kind === 'new' && styles.ribbonNew]}>
            <Text variant="caption" weight={600} align="center" style={styles.ribbonText}>
              {ribbon.text}
            </Text>
          </View>
        )}
        <View style={styles.heart}>
          <WishlistHeart productId={product.id} name={product.name_ar} />
        </View>
      </View>

      <View style={styles.body}>
        <PriceTag
          variant="stage"
          price={product.price_ils}
          from={product.price_varies}
          compareAt={product.compare_at_ils}
          pct={product.discount_pct}
        />
        <Text variant="callout" weight={600} numberOfLines={2} style={styles.name}>
          {product.name_ar}
        </Text>
        <View style={styles.foot}>
          <Text variant="footnote" tone="muted">
            {out ? 'نفدت الكمية' : product.volume_ml ? `${product.volume_ml} مل` : ''}
          </Text>
          {v ? (
            <AddToOrderButton
              variant="round"
              outOfStock={out}
              product={{
                id: v.id,
                slug: product.slug,
                sku: v.sku,
                name_ar: product.name_ar,
                variant_name_ar: v.label_ar,
                volume_ml: product.volume_ml,
                price_ils: v.price_ils,
                compare_at_ils: v.compare_at_ils,
                image_path: product.image_path,
              }}
            />
          ) : (
            // Options (size, colour) are chosen on the product's page.
            <PressableScale
              onPress={open}
              disabled={out}
              haptic="light"
              scaleTo={0.9}
              hitSlop={(TOUCH - layout.compact) / 2}
              accessibilityRole="link"
              accessibilityLabel={out ? 'نفدت الكمية' : `اختر ${joinAnd(product.option_names)}`}
              accessibilityState={{ disabled: out }}
              style={[roundButton.disc, out && roundButton.off]}
            >
              <Plus size={20} color={colors.onAccent} strokeWidth={2.5} />
            </PressableScale>
          )}
        </View>
      </View>
    </PressableScale>
  );
});

/** A card loading: the same stage, photo and text part. */
export function ProductCardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={[styles.photo, styles.photoEmpty]}>
        <BrandMark kind="seal" tone="mono" color={colors.line} width={56} />
      </View>
      <View style={styles.body}>
        <View style={styles.priceLine}>
          <Skeleton width="45%" height={text.headline.fontSize} />
        </View>
        <View style={[styles.name, styles.nameLines]}>
          <Skeleton width="90%" height={text.footnote.fontSize} />
          <Skeleton width="60%" height={text.footnote.fontSize} />
        </View>
        <View style={styles.foot}>
          <Skeleton width={48} height={12} />
          <Skeleton width={layout.compact} height={layout.compact} round />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: colors.stage, borderRadius: radius.md },
  // In normal flow above the text; the only part that clips (the ribbon), with the card's top corners.
  photo: { aspectRatio: 4 / 5, overflow: 'hidden', borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  // The product's own 4:5 box inside the photo (the website's 80% frame, contained): 10% from each side, 12% from
  // the top, 8% from the bottom, so the overlay covers the photo exactly.
  frame: { position: 'absolute', top: '12%', bottom: '8%', start: '10%', end: '10%' },
  // A photo that is not 4:5 leaves margins in the frame: white under the overlay, they come out exactly `stage`.
  frameWhite: { backgroundColor: colors.ground },
  outPhoto: { opacity: 0.45 },
  multiply: { backgroundColor: stageMultiply.color, opacity: stageMultiply.opacity },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  photoEmpty: { alignItems: 'center', justifyContent: 'center' },
  ribbon: {
    position: 'absolute',
    top: 14,
    start: -30,
    width: 116,
    paddingVertical: 3,
    backgroundColor: colors.sale,
    transform: [{ rotate: '45deg' }],
  },
  ribbonNew: { backgroundColor: colors.ribbonNew },
  ribbonText: { color: colors.onRibbon, lineHeight: 16 },
  heart: { position: 'absolute', top: 0, end: 0 },
  // Sizes to its content; grows to match a taller neighbour (the row stretches its cards), the button at the bottom.
  body: { flexGrow: 1, gap: space[1], paddingHorizontal: space[3], paddingTop: space[1], paddingBottom: space[3] },
  // Room for two lines of name even when it takes one, so cards in a row line up.
  name: { minHeight: text.callout.lineHeight * 2 },
  priceLine: { height: text.price.lineHeight, justifyContent: 'center' },
  nameLines: { justifyContent: 'space-evenly' },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    marginTop: 'auto',
  },
});
