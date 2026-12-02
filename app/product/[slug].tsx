import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { SiteFooter } from '../../components/SiteFooter';
import { AddToOrderButton } from '../../components/cart/AddToOrderButton';
import { CartButton } from '../../components/cart/CartButton';
import { BrandMark } from '../../components/brand/BrandMark';
import { BundleContents } from '../../components/products/BundleContents';
import { PriceTag } from '../../components/products/PriceTag';
import { VariantPicker } from '../../components/products/VariantPicker';
import { getProduct } from '../../lib/data';
import { metaLine, productImageSrc } from '../../lib/format';
import { initialVariant, type ProductDetail, type Variant } from '../../lib/queries';
import { RETURNS, SALON } from '../../lib/salon';
import { colors, font, radius, space, TOUCH, type } from '../../lib/theme';

/*
  One product, the website's /p/[slug] (ProductView + ProductPurchase) for a phone: the large photo in its ring frame
  with the colour seal in the corner, the name and the meta line, the description, a bundle's contents, the options,
  the price of the chosen variant and «أضف للطلب» (the website's ProductPurchase). Out of stock: «نفدت الكمية»,
  disabled, as on the website. The bar: back, and the cart with its count.
*/

type Load = { state: 'loading' } | { state: 'ready'; data: ProductDetail } | { state: 'missing' } | { state: 'error' };

export default function ProductScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const insets = useSafeAreaInsets();
  const [product, setProduct] = useState<Load>({ state: 'loading' });
  const [selected, setSelected] = useState<Variant | undefined>();
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const p = await getProduct(slug);
    if (p === 'missing') setProduct({ state: 'missing' });
    else if (!p) setProduct({ state: 'error' });
    else {
      setProduct({ state: 'ready', data: p });
      // Keep the chosen variant across a refresh, with its fresh price and stock.
      setSelected((cur) => p.variants.find((v) => v.id === cur?.id) ?? initialVariant(p));
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/products'));

  return (
    <View style={styles.root}>
      <View style={[styles.bar, { paddingTop: insets.top }]}>
        <Pressable onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel="رجوع" style={styles.backBtn}>
          {/* RTL: back points right. */}
          <ArrowRight size={24} color={colors.ink} />
        </Pressable>
        <CartButton />
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
      >
        {product.state === 'loading' && <ActivityIndicator color={colors.accent} style={styles.state} />}
        {product.state === 'missing' && (
          <View style={styles.state}>
            <AppText style={[type.title, styles.center]}>المنتج غير موجود</AppText>
            <AppText style={[type.body, styles.center, styles.muted]}>ربما لم يعد معروضاً. تصفّح باقي المنتجات.</AppText>
            <Button variant="ghost" onPress={() => router.replace('/products')}>
              كل المنتجات
            </Button>
          </View>
        )}
        {product.state === 'error' && (
          <View style={styles.state}>
            <AppText style={[type.body, styles.center]}>تعذّر تحميل المنتج الآن. حاول مرة أخرى بعد قليل.</AppText>
            <Button variant="ghost" onPress={load}>
              أعد المحاولة
            </Button>
          </View>
        )}
        {product.state === 'ready' && selected && <ProductBody product={product.data} selected={selected} onSelect={setSelected} />}
        {product.state !== 'loading' && (
          <View style={styles.footer}>
            <SiteFooter />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function ProductBody({ product, selected, onSelect }: { product: ProductDetail; selected: Variant; onSelect: (v: Variant) => void }) {
  const src = productImageSrc(product.image_path, 'lg');
  const out = selected.stock_state === 'out';
  const hasOptions = product.options.length > 0 && product.variants.length > 1;

  return (
    <View style={styles.body}>
      {/* The photo frame: a 2px ring, the photo inside on the sunk ground, the colour seal at the corner. */}
      <View style={styles.ring}>
        <View style={styles.photo}>
          {src ? (
            <Image
              source={src}
              style={[StyleSheet.absoluteFill, out && styles.outPhoto]}
              contentFit="cover"
              transition={150}
              accessibilityLabel={`${product.name_ar} من ${SALON.name}`}
            />
          ) : (
            <View style={styles.empty}>
              <BrandMark kind="seal" tone="mono" color={colors.lineStrong} width={96} />
            </View>
          )}
          <View style={styles.seal} pointerEvents="none">
            <BrandMark kind="seal" width={40} />
          </View>
        </View>
      </View>

      <View style={styles.titles}>
        <AppText style={type.displayMd} accessibilityRole="header">
          {product.name_ar}
        </AppText>
        <AppText style={[styles.meta, styles.muted]}>
          {metaLine(product.family_ar, product.category?.name_ar, product.volume_ml)}
        </AppText>
      </View>

      {product.description_ar ? <AppText style={type.body}>{product.description_ar}</AppText> : null}

      {product.bundle && <BundleContents lines={product.bundle} bundlePrice={selected.price_ils} />}

      {hasOptions && (
        <VariantPicker options={product.options} variants={product.variants} selected={selected} onSelect={onSelect} />
      )}

      <View style={styles.purchase}>
        <PriceTag price={selected.price_ils} compareAt={selected.compare_at_ils} />
        {selected.stock_state === 'low' && <AppText style={styles.low}>كمية محدودة</AppText>}
        <AddToOrderButton
          outOfStock={out}
          product={{
            id: selected.id,
            slug: product.slug,
            sku: selected.sku,
            name_ar: product.name_ar,
            variant_name_ar: selected.label_ar,
            volume_ml: product.volume_ml,
            price_ils: selected.price_ils,
            compare_at_ils: selected.compare_at_ils,
            image_path: product.image_path,
          }}
        />
      </View>

      <AppText style={[type.caption, styles.muted]}>
        {`${out ? 'من' : 'متوفر في'} ${SALON.name}، ${SALON.city}. تثبّت الطلب على واتساب، وتستلمه من الصالون. ${RETURNS.text}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[2],
    backgroundColor: colors.ground,
  },
  backBtn: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1 },
  body: { gap: space[6], paddingHorizontal: space[4], paddingTop: space[2], paddingBottom: space[12] },
  ring: { padding: space[2], borderWidth: 2, borderColor: colors.lineStrong, borderRadius: radius.md },
  photo: {
    aspectRatio: 4 / 5,
    borderRadius: radius.md - space[2],
    overflow: 'hidden',
    backgroundColor: colors.surfaceSunk,
  },
  outPhoto: { opacity: 0.45 },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  seal: { position: 'absolute', bottom: space[2], end: space[2] },
  titles: { gap: space[1] },
  meta: { fontSize: 16, lineHeight: 16 * 1.5 },
  muted: { color: colors.inkMuted },
  purchase: { gap: space[3], alignItems: 'flex-start' },
  low: { ...font(500), fontSize: 14, lineHeight: 21, color: colors.oud },
  state: { alignItems: 'center', gap: space[4], paddingHorizontal: space[4], paddingVertical: space[16] },
  center: { textAlign: 'center' },
  footer: { flexGrow: 1, justifyContent: 'flex-end' },
});
