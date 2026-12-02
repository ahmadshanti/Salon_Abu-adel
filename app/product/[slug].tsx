import { router, useLocalSearchParams } from 'expo-router';
import { Banknote, RefreshCcw, Store } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AddToOrderButton } from '../../components/cart/AddToOrderButton';
import { ProductRail } from '../../components/home/ProductRail';
import { BundleContents } from '../../components/products/BundleContents';
import { PriceTag } from '../../components/products/PriceTag';
import { ProductGallery } from '../../components/products/ProductGallery';
import { VariantPicker } from '../../components/products/VariantPicker';
import { WishlistHeart } from '../../components/products/WishlistHeart';
import { BottomBar } from '../../components/ui/BottomBar';
import { CartButton } from '../../components/ui/CartButton';
import { EmptyState } from '../../components/ui/EmptyState';
import { NavBar, useCollapsingHeader } from '../../components/ui/LargeHeader';
import { ListGroup, ListRow } from '../../components/ui/List';
import { useScreenMargin } from '../../components/ui/Screen';
import { Skeleton, SkeletonText } from '../../components/ui/Skeleton';
import { Text } from '../../components/ui/Text';
import { getProduct } from '../../lib/data';
import { metaLine, productImageSrc } from '../../lib/format';
import { RAIL_MAX } from '../../lib/home-rails';
import { useHome } from '../../lib/home-store';
import { initialVariant, type ProductCard, type ProductDetail, type Variant } from '../../lib/queries';
import { RETURNS, SALON } from '../../lib/salon';
import { colors, layout, space, text, ui } from '../../lib/theme';

/*
  One product (design pass D4), the website's /p/[slug] (ProductView + ProductPurchase) for a phone:
  - the bar: back, the product's name once its title has scrolled away, and the cart;
  - the photo on its light stage (ProductGallery: dots when there are several, a tap opens it full screen) with the
    heart in its corner; the name, the family or category and the size; «كمية محدودة» / «نفدت الكمية»;
  - the description, a bundle's contents, the options (VariantPicker, the website's rules);
  - a quiet grouped list: collected at the salon, paid on collection after WhatsApp, the exchange rule;
  - «من نفس الرف»: the same category's other products, as on the website;
  - the bottom bar: the chosen variant's price and «أضف للطلب» (success haptic; the cart's badge pops).
  The card the shelf showed is in the catalog already, so the photo, name and price show at once while the rest
  loads (skeletons below them). No footer.
*/

type Load = { state: 'loading' } | { state: 'ready'; data: ProductDetail } | { state: 'missing' } | { state: 'error' };

export default function ProductScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { catalog } = useHome();
  const margin = useScreenMargin();
  const { width } = useWindowDimensions();
  const { scrollY, onScroll } = useCollapsingHeader();
  const [product, setProduct] = useState<Load>({ state: 'loading' });
  const [selected, setSelected] = useState<Variant | undefined>();
  const [refreshing, setRefreshing] = useState(false);
  const [barHeight, setBarHeight] = useState(layout.button + space[6]);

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

  const card = useMemo(() => catalog?.products.find((p) => p.slug === slug), [catalog, slug]);
  const detail = product.state === 'ready' ? product.data : null;
  const related = useMemo(() => {
    const categoryId = detail?.category_id ?? card?.category_id;
    if (!catalog || !categoryId) return null;
    const items = catalog.products.filter((p) => p.category_id === categoryId && p.slug !== slug && p.stock_state !== 'out');
    return { items: items.slice(0, RAIL_MAX), total: items.length };
  }, [catalog, detail, card, slug]);

  const stage = width - margin * 2;
  const name = detail?.name_ar ?? card?.name_ar;
  const id = detail?.id ?? card?.id;
  const image = detail?.image_path ?? card?.image_path ?? null;
  const out = selected ? selected.stock_state === 'out' : card?.stock_state === 'out';

  if (product.state === 'missing' || (product.state === 'error' && !card)) {
    return (
      <View style={styles.root}>
        <NavBar back trailing={<CartButton />} />
        {product.state === 'missing' ? (
          <EmptyState
            title="المنتج غير موجود"
            message="ربما لم يعد معروضاً. تصفّح باقي المنتجات."
            action={{ title: 'كل المنتجات', onPress: () => router.navigate('/products') }}
          />
        ) : (
          <EmptyState title="تعذّر تحميل المنتج الآن" message="تأكد من الاتصال وحاول مرة أخرى." action={{ title: 'أعد المحاولة', onPress: refresh }} />
        )}
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <NavBar title={name} scrollY={scrollY} back trailing={<CartButton />} />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: barHeight + layout.sectionGap }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
      >
        <View style={[styles.stack, { paddingHorizontal: margin }]}>
          <ProductGallery
            photos={image ? [productImageSrc(image, 'lg')!] : []}
            width={stage}
            label={name ? `${name} من ${SALON.name}` : SALON.name}
            dim={out}
            corner={id && name ? <WishlistHeart productId={id} name={name} size={22} /> : null}
          />

          <View style={styles.titles}>
            {name ? (
              <Text variant="title" weight={700} accessibilityRole="header">
                {name}
              </Text>
            ) : (
              <Skeleton width="70%" height={text.title.fontSize} />
            )}
            {detail || card ? (
              <Text variant="callout" tone="muted">
                {metaLine(
                  (detail ?? card)!.family_ar,
                  detail?.category?.name_ar ?? catalog?.categories.find((c) => c.id === card?.category_id)?.name_ar,
                  (detail ?? card)!.volume_ml,
                )}
              </Text>
            ) : (
              <Skeleton width="40%" height={text.callout.fontSize} />
            )}
            {selected?.stock_state === 'low' && (
              <Text variant="footnote" weight={500} style={styles.low}>
                كمية محدودة
              </Text>
            )}
          </View>

          {detail && selected ? (
            <Details product={detail} selected={selected} onSelect={setSelected} />
          ) : product.state === 'error' ? (
            <EmptyState title="تعذّر تحميل التفاصيل الآن" action={{ title: 'أعد المحاولة', onPress: refresh }} />
          ) : (
            <SkeletonText lines={3} variant="body" />
          )}

          <ListGroup icons>
            <ListRow
              title="الاستلام من الصالون"
              subtitle={`${SALON.name}، ${SALON.city}`}
              icon={<Store size={18} color={colors.accentInk} />}
            />
            <ListRow
              title="الدفع عند الاستلام"
              subtitle="تثبّت الطلب على واتساب، وتدفع لما تستلمه."
              icon={<Banknote size={18} color={colors.accentInk} />}
            />
            <ListRow title="الاستبدال" subtitle={RETURNS.text} icon={<RefreshCcw size={18} color={colors.accentInk} />} />
          </ListGroup>
        </View>

        {related && related.items.length > 0 && catalog && (
          <View style={styles.related}>
            <ProductRail
              title="من نفس الرف"
              rail={related}
              categories={catalog.categories}
              onAll={() => {
                const cat = catalog.categories.find((c) => c.id === (detail?.category_id ?? card?.category_id))?.slug;
                router.navigate({ pathname: '/products', params: cat ? { cat } : {} });
              }}
            />
          </View>
        )}
      </Animated.ScrollView>

      <BottomBar onHeight={setBarHeight}>
        <Purchase detail={detail} selected={selected} card={card} />
      </BottomBar>
    </View>
  );
}

/** The description, a bundle's contents and the options. */
function Details({ product, selected, onSelect }: { product: ProductDetail; selected: Variant; onSelect: (v: Variant) => void }) {
  const hasOptions = product.options.length > 0 && product.variants.length > 1;
  return (
    <>
      {product.description_ar ? <Text variant="body">{product.description_ar}</Text> : null}
      {product.bundle && <BundleContents lines={product.bundle} bundlePrice={selected.price_ils} />}
      {hasOptions && <VariantPicker options={product.options} variants={product.variants} selected={selected} onSelect={onSelect} />}
    </>
  );
}

/** The bottom bar: the chosen variant's price and «أضف للطلب»; the shelf card's price until the product is in. */
function Purchase({ detail, selected, card }: { detail: ProductDetail | null; selected: Variant | undefined; card: ProductCard | undefined }) {
  return (
    <>
      <View style={styles.price}>
        {selected ? (
          <PriceTag price={selected.price_ils} compareAt={selected.compare_at_ils} />
        ) : card ? (
          <PriceTag price={card.price_ils} compareAt={card.compare_at_ils} from={card.price_varies} />
        ) : (
          <Skeleton width={72} height={text.title.fontSize} />
        )}
      </View>
      {detail && selected ? (
        <AddToOrderButton
          outOfStock={selected.stock_state === 'out'}
          product={{
            id: selected.id,
            slug: detail.slug,
            sku: selected.sku,
            name_ar: detail.name_ar,
            variant_name_ar: selected.label_ar,
            volume_ml: detail.volume_ml,
            price_ils: selected.price_ils,
            compare_at_ils: selected.compare_at_ils,
            image_path: detail.image_path,
          }}
        />
      ) : (
        <Skeleton width="auto" height={layout.button} round style={styles.buttonSkeleton} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.background },
  stack: { gap: layout.sectionGap - space[2], paddingTop: space[1] },
  titles: { gap: space[1], marginTop: -space[2] },
  low: { color: colors.oud },
  related: { marginTop: layout.sectionGap },
  price: { minWidth: space[24] },
  buttonSkeleton: { flex: 1 },
});
