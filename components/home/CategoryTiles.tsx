import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { Category } from '../../lib/queries';
import { colors, hairline, radius, space, text, ui } from '../../lib/theme';
import { CategoryIcon } from '../CategoryIcon';
import { PressableScale } from '../ui/PressableScale';
import { Skeleton } from '../ui/Skeleton';
import { useScreenMargin } from '../ui/Screen';
import { Text } from '../ui/Text';
import { SectionHeader } from './SectionHeader';

/*
  The categories as a row of tiles (the website's CategoryStrip place="home"): «كل المنتجات» first, then each category
  with a live product, in their order, each with its icon. A tile opens المنتجات on that category.
*/
export function CategoryTiles({ categories }: { categories: (Category & { count: number })[] }) {
  const margin = useScreenMargin();
  const open = (slug: string | null) => router.navigate({ pathname: '/products', params: { cat: slug ?? '' } });
  const tiles = [{ slug: null as string | null, name_ar: 'كل المنتجات', icon: 'all' }, ...categories];

  return (
    <View style={styles.section}>
      <SectionHeader title="المتجر" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: margin }]}>
        {tiles.map((c) => (
          <PressableScale
            key={c.slug ?? 'all'}
            onPress={() => open(c.slug)}
            haptic="light"
            accessibilityRole="button"
            accessibilityLabel={c.name_ar}
            style={styles.tile}
          >
            <View style={styles.icon}>
              <CategoryIcon name={c.icon} size={28} color={colors.accentInk} />
            </View>
            <Text variant="footnote" weight={500} align="center" numberOfLines={2} style={styles.name}>
              {c.name_ar}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
}

/** The row's skeleton: the same title, tiles of the same size. */
export function CategoryTilesSkeleton() {
  const margin = useScreenMargin();
  return (
    <View style={styles.section}>
      <SectionHeader title="المتجر" />
      <View style={[styles.row, styles.skeletonRow, { paddingHorizontal: margin }]}>
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={styles.tile}>
            <Skeleton width={space[16]} height={space[16]} style={styles.skeletonIcon} />
            <View style={[styles.name, styles.skeletonName]}>
              <Skeleton width="70%" height={text.footnote.fontSize} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const TILE = 80;

const styles = StyleSheet.create({
  section: { gap: space[2] },
  row: { gap: space[2], paddingVertical: space[1] },
  tile: { width: TILE, alignItems: 'center', gap: space[2] },
  /** Two lines, whatever the name's length: the row never changes height. */
  name: { height: text.footnote.lineHeight * 2 },
  skeletonRow: { flexDirection: 'row', overflow: 'hidden' },
  skeletonIcon: { borderRadius: radius.lg, marginVertical: 0 },
  skeletonName: { alignSelf: 'stretch', alignItems: 'center', paddingTop: space[1] },
  icon: {
    width: space[16],
    height: space[16],
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ui.card,
    borderWidth: hairline,
    borderColor: ui.separator,
  },
});
