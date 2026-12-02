import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { SiteFooter } from '../../components/SiteFooter';
import { CartButton } from '../../components/cart/CartButton';
import { CategoryChips, type Chip } from '../../components/products/CategoryChips';
import { ProductCard } from '../../components/products/ProductCard';
import { getCatalog } from '../../lib/data';
import { productCount } from '../../lib/format';
import { categoryTiles, type Catalog, type ProductCard as Card } from '../../lib/queries';
import { colors, space, type } from '../../lib/theme';

/*
  المنتجات, the website's /products and /c/[slug] pages for a phone: the title and the count, the categories strip
  («الكل» first), then the shelf, two cards a row. A chip shows one category (its name and description as the title),
  as the website's category page. Active products only, read live as a guest.
*/

type Load = { state: 'loading' } | { state: 'ready'; data: Catalog } | { state: 'error' };

export default function ProductsScreen() {
  const insets = useSafeAreaInsets();
  const [catalog, setCatalog] = useState<Load>({ state: 'loading' });
  const [chosen, setChosen] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const c = await getCatalog();
    setCatalog(c ? { state: 'ready', data: c } : { state: 'error' });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const tiles = useMemo(() => (catalog.state === 'ready' ? categoryTiles(catalog.data) : []), [catalog]);
  const chips: Chip[] = useMemo(
    () =>
      catalog.state === 'ready'
        ? [{ id: null, label: 'الكل', count: catalog.data.products.length }, ...tiles.map((t) => ({ id: t.id, label: t.name_ar, count: t.count }))]
        : [],
    [catalog, tiles],
  );
  const category = tiles.find((t) => t.id === chosen);
  const products: Card[] =
    catalog.state === 'ready' ? catalog.data.products.filter((p) => !chosen || p.category_id === chosen) : [];

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + space[2] }]}>
      <View style={styles.bar}>
        <CartButton />
      </View>
      <View style={styles.titles}>
        <AppText style={type.displayLg} accessibilityRole="header">
          {category?.name_ar ?? 'كل المنتجات'}
        </AppText>
        {category?.description_ar ? <AppText style={[type.body, styles.muted]}>{category.description_ar}</AppText> : null}
        {catalog.state === 'ready' && <AppText style={[type.label, styles.muted]}>{productCount(products.length)}</AppText>}
      </View>
      {chips.length > 1 && <CategoryChips chips={chips} chosen={chosen} onChoose={setChosen} />}
    </View>
  );

  return (
    <FlatList
      style={styles.root}
      contentContainerStyle={styles.content}
      data={products}
      keyExtractor={(p) => p.id}
      numColumns={2}
      columnWrapperStyle={styles.row}
      renderItem={({ item }) => (
        <View style={styles.cell}>
          <ProductCard product={item} />
        </View>
      )}
      ListHeaderComponent={header}
      ListEmptyComponent={
        catalog.state === 'loading' ? (
          <ActivityIndicator color={colors.accent} style={styles.state} />
        ) : catalog.state === 'error' ? (
          <View style={styles.state}>
            <AppText style={[type.body, styles.center]}>تعذّر تحميل المنتجات الآن. حاول مرة أخرى بعد قليل.</AppText>
            <Button variant="ghost" onPress={load}>
              أعد المحاولة
            </Button>
          </View>
        ) : (
          <AppText style={[type.body, styles.center, styles.state]}>لا توجد منتجات حالياً.</AppText>
        )
      }
      ListFooterComponent={<View style={styles.footer}><SiteFooter /></View>}
      ListFooterComponentStyle={styles.footerWrap}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  content: { flexGrow: 1 },
  header: { gap: space[4], paddingBottom: space[6] },
  // The cart at the inline end (the left in Arabic), where the website's header has its bottle.
  bar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: space[2] },
  titles: { gap: space[1], paddingHorizontal: space[4] },
  muted: { color: colors.inkMuted },
  // The website's shelf on a phone: two columns, 16px between them, 32px between rows.
  row: { gap: space[4], paddingHorizontal: space[4], marginBottom: space[8] },
  cell: { flex: 1 / 2 },
  state: { alignItems: 'center', gap: space[4], paddingHorizontal: space[4], paddingVertical: space[16] },
  center: { textAlign: 'center' },
  footerWrap: { flexGrow: 1, justifyContent: 'flex-end' },
  footer: { marginTop: space[8] },
});
