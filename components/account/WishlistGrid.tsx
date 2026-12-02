import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useHome } from '../../lib/home-store';
import type { ProductCard as Card } from '../../lib/queries';
import { hairline, layout, radius, space, ui } from '../../lib/theme';
import { useWishlist } from '../../lib/wishlist-store';
import { ProductCard, ProductCardSkeleton } from '../products/ProductCard';
import { Button } from '../ui/Button';
import { ListGroup, ListRow } from '../ui/List';
import { Text } from '../ui/Text';

/*
  «المفضلة» in حسابي (D6): the saved products, newest first, as the shelf's cards two a row: the first four, then
  «كل المفضلة» opens the whole list (app/wishlist.tsx). A product no longer shown is left out, as on the website.
  Signed out (`guest`) it shows the phone's list only when it has something, with the website's line about signing in.
*/

const SHOWN = 4;

/** The saved products the catalog still shows, newest first; undefined while either is on its way. */
export function useWishlistProducts(): Card[] | undefined {
  const { ids, synced } = useWishlist();
  const { catalog } = useHome();
  return useMemo(() => {
    if (!synced || catalog === undefined) return undefined;
    if (!catalog) return [];
    const byId = new Map(catalog.products.map((p) => [p.id, p]));
    return ids.map((id) => byId.get(id)).filter((p): p is Card => !!p);
  }, [ids, synced, catalog]);
}

/** Cards two a row (the last one alone at the start). */
export function pairsOf<T>(list: T[]): T[][] {
  const pairs: T[][] = [];
  for (let i = 0; i < list.length; i += 2) pairs.push(list.slice(i, i + 2));
  return pairs;
}

export function WishlistGrid({ guest }: { guest?: boolean }) {
  const products = useWishlistProducts();
  if (guest && !products?.length) return null;

  return (
    <View style={styles.section}>
      <Text variant="footnote" tone="muted" weight={500} style={styles.title} accessibilityRole="header">
        المفضلة
      </Text>
      {products === undefined ? (
        <View style={styles.row}>
          <View style={styles.cell}>
            <ProductCardSkeleton />
          </View>
          <View style={styles.cell}>
            <ProductCardSkeleton />
          </View>
        </View>
      ) : products.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="callout" tone="muted">
            احفظ المنتجات اللي بتعجبك بالقلب، وبتلاقيها هون.
          </Text>
          <Button title="تصفّح المنتجات" variant="plain" size="small" onPress={() => router.navigate('/products')} style={styles.start} />
        </View>
      ) : (
        <>
          {pairsOf(products.slice(0, SHOWN)).map((pair) => (
            <View key={pair[0].id} style={styles.row}>
              {[0, 1].map((i) => (
                <View key={i} style={styles.cell}>
                  {pair[i] ? <ProductCard product={pair[i]} /> : null}
                </View>
              ))}
            </View>
          ))}
          {products.length > SHOWN && (
            <ListGroup>
              <ListRow title={`كل المفضلة (${products.length})`} onPress={() => router.push('/wishlist')} />
            </ListGroup>
          )}
        </>
      )}
      {guest && (
        <Text variant="footnote" tone="muted" style={styles.title}>
          محفوظة على هالجهاز. سجّل دخول عشان تحفظها على كل أجهزتك.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: layout.cardGap },
  title: { paddingHorizontal: layout.cardPadding },
  row: { flexDirection: 'row', gap: layout.cardGap },
  cell: { flex: 1 },
  empty: {
    gap: space[1],
    padding: layout.cardPadding,
    paddingBottom: space[2],
    borderRadius: radius.md,
    borderWidth: hairline,
    borderColor: ui.separator,
    backgroundColor: ui.card,
  },
  start: { alignSelf: 'flex-start', marginStart: -space[2] },
});
