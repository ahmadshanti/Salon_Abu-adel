import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { openProductPage } from '../../lib/browser';
import { productImageSrc, ribbonOf } from '../../lib/format';
import type { ProductCard as Card } from '../../lib/queries';
import { colors, font, radius, space, stageMultiply, TOUCH } from '../../lib/theme';
import { AppText } from '../AppText';
import { BrandMark } from '../brand/BrandMark';
import { CartPlusIcon } from '../icons';
import { PriceTag } from './PriceTag';

/*
  The product card, the website's SealStage (size "md", ../Adli/CLAUDE.md and docs/design-system/components/SealStage):
  one surface in `stage`, radius md, no rings, no seal, no divider. In order:
  - the photo: 4:5, the product at about 80% (contained), blended into the stage (lib/theme stageMultiply) so a white
    photo ground disappears; out of stock dims the photo only (0.45). The ribbon across the top right corner:
    «‎-X%» in `sale` or «جديد» in `ribbonNew`, white text, the discount wins;
  - the price (bold green, ₪ smaller, the old price struck beside it), the name (two lines at most);
  - at the bottom the size («100 مل») and the small dark square: on the website «أضف للطلب»; here «اطلب», which opens
    the product's page on adlisalon.com. Out of stock: disabled.
  The small photo (.sm.webp) in lists. A tap on the card opens the product page in the app.
*/
export const ProductCard = memo(function ProductCard({ product }: { product: Card }) {
  const out = product.stock_state === 'out';
  const src = productImageSrc(product.image_path, 'sm');
  const ribbon = ribbonOf(product, product.is_new);
  const open = () => router.push({ pathname: '/product/[slug]', params: { slug: product.slug } });

  return (
    <Pressable onPress={open} style={({ pressed }) => [styles.card, pressed && styles.pressed]} accessibilityRole="link">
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
            <AppText style={styles.ribbonText}>{ribbon.text}</AppText>
          </View>
        )}
      </View>

      <View style={styles.body}>
        <PriceTag
          variant="stage"
          price={product.price_ils}
          from={product.price_varies}
          compareAt={product.compare_at_ils}
          pct={product.discount_pct}
        />
        <AppText style={styles.name} numberOfLines={2}>
          {product.name_ar}
        </AppText>
        <View style={styles.foot}>
          <AppText style={styles.size}>{product.volume_ml ? `${product.volume_ml} مل` : ''}</AppText>
          <Pressable
            onPress={() => openProductPage(product.slug)}
            disabled={out}
            hitSlop={(TOUCH - 40) / 2}
            accessibilityRole="button"
            accessibilityLabel={out ? 'نفدت الكمية' : `اطلب ${product.name_ar}`}
            accessibilityState={{ disabled: out }}
            style={({ pressed }) => [styles.cartBtn, pressed && styles.cartPressed, out && styles.cartDisabled]}
          >
            <CartPlusIcon size={20} color={colors.ground} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: colors.stage, borderRadius: radius.md, overflow: 'hidden' },
  pressed: { opacity: 0.92 },
  photo: { aspectRatio: 4 / 5 },
  // The product's own 4:5 box inside the photo (the website's 80% frame, contained): 10% from each side, 12% from
  // the top, 8% from the bottom, so the overlay covers the photo exactly.
  frame: { position: 'absolute', top: '12%', bottom: '8%', start: '10%', end: '10%' },
  // A photo that is not 4:5 leaves margins in the frame: white under the overlay, they come out exactly `stage`, as the
  // website's multiply leaves the stage untouched there.
  frameWhite: { backgroundColor: colors.ground },
  outPhoto: { opacity: 0.45 },
  multiply: { backgroundColor: stageMultiply.color, opacity: stageMultiply.opacity },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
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
  ribbonText: { ...font(600), fontSize: 12, lineHeight: 12 * 1.4, color: colors.onRibbon, textAlign: 'center' },
  body: { flex: 1, gap: space[1], paddingHorizontal: space[3], paddingBottom: space[3] },
  name: { ...font(600), fontSize: 16, lineHeight: 16 * 1.45 },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    marginTop: 'auto',
    paddingTop: space[1],
  },
  size: { fontSize: 13, lineHeight: 18, color: colors.inkMuted },
  cartBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md - space[1],
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartPressed: { backgroundColor: colors.accent, transform: [{ scale: 0.94 }] },
  cartDisabled: { opacity: 0.35 },
});
