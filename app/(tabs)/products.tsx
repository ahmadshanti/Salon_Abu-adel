import { router, useLocalSearchParams } from 'expo-router';
import { Search } from 'lucide-react-native';
import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { ProductCard, ProductCardSkeleton } from '../../components/products/ProductCard';
import { ShelfBar, ShelfBarSkeleton, ShelfSheet } from '../../components/products/ShelfBar';
import { CartButton } from '../../components/ui/CartButton';
import { EmptyState } from '../../components/ui/EmptyState';
import { LargeTitle, NavBar, useCollapsingHeader } from '../../components/ui/LargeHeader';
import { PressableScale } from '../../components/ui/PressableScale';
import { useScreenMargin } from '../../components/ui/Screen';
import { Skeleton } from '../../components/ui/Skeleton';
import { Text } from '../../components/ui/Text';
import { productCount } from '../../lib/format';
import { refreshCatalog, useHome } from '../../lib/home-store';
import { categoryTiles, type ProductCard as Card } from '../../lib/queries';
import { cleanQuery } from '../../lib/search';
import { isPriceBand, isSort, NO_FILTERS, shelf, shelfSearchIndex, type ShelfFilters } from '../../lib/shelf';
import { colors, hairline, layout, space, text, TOUCH, ui } from '../../lib/theme';

/*
  المنتجات (design pass D4), the website's /products and /c/[slug] for a phone:
  - the title large at the top («المنتجات», or the chosen category with its description) and the count; it collapses
    into the bar as the shelf scrolls. The bar: the search (its own screen, app/search.tsx) and the cart;
  - the chips, sticky under the bar: the categories, then «ترتيب وفلترة» (the website's sorts, price bands and stock),
    «خصومات» and «وصل حديثاً», and the search or campaign the shelf was opened with;
  - the cards two a row (ProductCard: the heart, the round green add button).
  The catalog is الرئيسية's (lib/home-store.ts: fetched at launch, saved on the phone), so the shelf is usually full at
  its first frame; until it is, skeletons of the same shape. Pull to refresh reads it again. No footer.

  The filters live in the screen's address (?cat= ?q= ?offers=1 ?new=1 ?stock=1 ?price= ?sort= ?campaign=), as on the
  website: الرئيسية's «الكل» and the search's «كل النتائج» open the shelf with theirs, and every chip writes there.
*/

type Params = { cat?: string; q?: string; offers?: string; new?: string; stock?: string; price?: string; sort?: string; campaign?: string };

function readFilters(p: Params): ShelfFilters {
  return {
    q: cleanQuery(p.q),
    offers: p.offers === '1',
    fresh: p.new === '1',
    stock: p.stock === '1',
    price: isPriceBand(p.price) ? p.price : null,
    sort: isSort(p.sort) ? p.sort : 'default',
    campaign: p.campaign || null,
  };
}

/** A change, written into the address (undefined takes a parameter off). */
function writeFilters(patch: Partial<ShelfFilters>) {
  const out: Record<string, string | undefined> = {};
  if ('q' in patch) out.q = cleanQuery(patch.q) || undefined;
  if ('offers' in patch) out.offers = patch.offers ? '1' : undefined;
  if ('fresh' in patch) out.new = patch.fresh ? '1' : undefined;
  if ('stock' in patch) out.stock = patch.stock ? '1' : undefined;
  if ('price' in patch) out.price = patch.price ?? undefined;
  if ('sort' in patch) out.sort = patch.sort && patch.sort !== 'default' ? patch.sort : undefined;
  if ('campaign' in patch) out.campaign = patch.campaign ?? undefined;
  router.setParams(out);
}

type Row = { key: 'title' } | { key: 'bar' } | { key: string; pair: (Card | null)[] } | { key: 'state' };

const SKELETON_ROWS = 3;

export default function ProductsScreen() {
  const { catalog } = useHome();
  const params = useLocalSearchParams<Params>();
  const margin = useScreenMargin();
  const { scrollY, onScroll } = useCollapsingHeader();
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState(false);
  const titleBottom = useSharedValue(Number.MAX_SAFE_INTEGER);

  const { q, offers, new: fresh, stock, price, sort, campaign } = params;
  const filters = useMemo(
    () => readFilters({ q, offers, new: fresh, stock, price, sort, campaign }),
    [q, offers, fresh, stock, price, sort, campaign],
  );
  const tiles = useMemo(() => (catalog ? categoryTiles(catalog) : []), [catalog]);
  const category = (params.cat && tiles.find((t) => t.slug === params.cat)) || null;
  const index = useMemo(() => (catalog ? shelfSearchIndex(catalog.products, catalog.categories) : null), [catalog]);
  // The chips answer a tap at once; the cards follow a moment later (React may spread their drawing over frames).
  const shown = useDeferredValue(filters);
  const shownCategory = useDeferredValue(category?.id ?? null);
  const products = useMemo(
    () => (catalog ? shelf(catalog.products, index, shown, shownCategory) : []),
    [catalog, index, shown, shownCategory],
  );
  const campaignName = (filters.campaign && catalog?.campaigns.find((c) => c.slug === filters.campaign)?.name_ar) || null;

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await refreshCatalog();
    setRefreshing(false);
  }, []);

  const choose = (id: string | null) => router.setParams({ cat: id ? tiles.find((t) => t.id === id)?.slug : undefined });
  const clearAll = () => {
    router.setParams({ cat: undefined });
    writeFilters(NO_FILTERS);
  };

  const rows: Row[] = useMemo(() => {
    const head: Row[] = [{ key: 'title' }, { key: 'bar' }];
    if (catalog === undefined) {
      return [...head, ...Array.from({ length: SKELETON_ROWS }, (_, i) => ({ key: `skeleton-${i}`, pair: [null, null] }))];
    }
    if (!catalog || products.length === 0) return [...head, { key: 'state' }];
    const pairs: Row[] = [];
    for (let i = 0; i < products.length; i += 2) pairs.push({ key: products[i].id, pair: products.slice(i, i + 2) });
    return [...head, ...pairs];
  }, [catalog, products]);

  // The hairline under the sticky chips, once the title has scrolled under the bar.
  const stuck = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value - titleBottom.value, [-8, 0], [0, 1], Extrapolation.CLAMP),
  }));

  const title = category?.name_ar ?? 'المنتجات';

  const renderRow = ({ item }: { item: Row }) => {
    if (item.key === 'title') {
      return (
        <View onLayout={(e) => (titleBottom.value = e.nativeEvent.layout.height)}>
          <LargeTitle
            title={title}
            scrollY={scrollY}
            subtitle={
              <View style={styles.subtitle}>
                {category?.description_ar ? (
                  <Text variant="callout" tone="muted">
                    {category.description_ar}
                  </Text>
                ) : null}
                {catalog ? (
                  <Text variant="footnote" tone="muted" weight={500}>
                    {productCount(products.length)}
                  </Text>
                ) : catalog === undefined ? (
                  <Skeleton width={72} height={text.footnote.fontSize} />
                ) : null}
              </View>
            }
          />
        </View>
      );
    }
    if (item.key === 'bar') {
      return (
        <View>
          {catalog ? (
            <ShelfBar
              categories={tiles}
              total={catalog.products.length}
              chosen={category?.id ?? null}
              onChoose={choose}
              campaignName={campaignName}
              onOpenSheet={() => setSheet(true)}
              filters={filters}
              onChange={writeFilters}
            />
          ) : catalog === undefined ? (
            <ShelfBarSkeleton />
          ) : null}
          <Animated.View style={[styles.hairline, stuck]} />
        </View>
      );
    }
    if (item.key === 'state') {
      return catalog === null ? (
        <EmptyState title="تعذّر تحميل المنتجات الآن" message="تأكد من الاتصال وحاول مرة أخرى." action={{ title: 'أعد المحاولة', onPress: refresh }} />
      ) : (
        <EmptyState
          title="ما في منتجات بهالاختيار"
          message="جرّب قسماً آخر أو أزل بعض الفلاتر."
          action={{ title: 'اعرض كل المنتجات', onPress: clearAll }}
        />
      );
    }
    if (!('pair' in item)) return null;
    return <PairRow pair={item.pair} margin={margin} />;
  };

  return (
    <View style={styles.root}>
      <NavBar
        title={title}
        scrollY={scrollY}
        trailing={
          <>
            <PressableScale
              onPress={() => router.push('/search')}
              haptic="light"
              accessibilityRole="button"
              accessibilityLabel="ابحث عن منتج"
              style={styles.icon}
            >
              <Search size={22} color={colors.accentInk} strokeWidth={2.25} />
            </PressableScale>
            <CartButton />
          </>
        }
      />
      <Animated.FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        renderItem={renderRow}
        stickyHeaderIndices={[1]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardDismissMode="on-drag"
        initialNumToRender={4}
        maxToRenderPerBatch={2}
        windowSize={5}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
      />
      <ShelfSheet visible={sheet} onClose={() => setSheet(false)} filters={filters} onChange={writeFilters} count={products.length} />
    </View>
  );
}

/** Two cards side by side (skeletons while the catalog loads); the same pair isn't drawn again. */
const PairRow = memo(function PairRow({ pair, margin }: { pair: (Card | null)[]; margin: number }) {
  return (
    <View style={[styles.row, { paddingHorizontal: margin }]}>
      {[0, 1].map((i) => {
        const p = pair[i];
        return (
          <View key={i} style={styles.cell}>
            {p ? <ProductCard product={p} /> : pair.length === 2 ? <ProductCardSkeleton /> : null}
          </View>
        );
      })}
    </View>
  );
}, (a, b) => a.margin === b.margin && a.pair.length === b.pair.length && a.pair.every((p, i) => p === b.pair[i]));

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.background },
  content: { paddingBottom: layout.sectionGap },
  icon: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  subtitle: { gap: space[1] },
  hairline: { height: hairline, backgroundColor: ui.separator },
  row: { flexDirection: 'row', gap: layout.cardGap, marginTop: layout.cardGap },
  cell: { flex: 1 },
});
