import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { pairsOf, useWishlistProducts } from '../components/account/WishlistGrid';
import { ProductCard, ProductCardSkeleton } from '../components/products/ProductCard';
import { EmptyState } from '../components/ui/EmptyState';
import { LargeTitle, NavBar, useCollapsingHeader } from '../components/ui/LargeHeader';
import { useScreenMargin } from '../components/ui/Screen';
import type { ProductCard as Card } from '../lib/queries';
import { layout, ui } from '../lib/theme';

/** «المفضلة», the whole list (from حسابي's «كل المفضلة»): the shelf's cards two a row, newest first. */
export default function WishlistScreen() {
  const products = useWishlistProducts();
  const margin = useScreenMargin();
  const { scrollY, onScroll } = useCollapsingHeader();
  const pairs: (Card | null)[][] = products === undefined ? [[null, null], [null, null]] : pairsOf(products);

  return (
    <View style={styles.root}>
      <NavBar title="المفضلة" scrollY={scrollY} back />
      <Animated.FlatList
        data={pairs}
        keyExtractor={(pair, i) => pair[0]?.id ?? `s${i}`}
        onScroll={onScroll}
        scrollEventThrottle={16}
        initialNumToRender={4}
        maxToRenderPerBatch={2}
        windowSize={5}
        ListHeaderComponent={<LargeTitle title="المفضلة" scrollY={scrollY} />}
        ListEmptyComponent={
          <EmptyState
            title="المفضلة فاضية"
            message="احفظ المنتجات اللي بتعجبك بالقلب، وبتلاقيها هون."
            action={{ title: 'تصفّح المنتجات', onPress: () => router.navigate('/products') }}
          />
        }
        contentContainerStyle={styles.content}
        renderItem={({ item }) => (
          <View style={[styles.row, { paddingHorizontal: margin }]}>
            {[0, 1].map((i) => (
              <View key={i} style={styles.cell}>
                {item[i] ? <ProductCard product={item[i]} /> : products === undefined ? <ProductCardSkeleton /> : null}
              </View>
            ))}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.background },
  content: { paddingBottom: layout.sectionGap },
  row: { flexDirection: 'row', gap: layout.cardGap, marginBottom: layout.cardGap },
  cell: { flex: 1 },
});
