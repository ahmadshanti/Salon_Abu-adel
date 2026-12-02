import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import type { Category } from '../../lib/queries';
import { colors, hairline, radius, space, ui } from '../../lib/theme';
import { CategoryIcon } from '../CategoryIcon';
import { PressableScale } from '../ui/PressableScale';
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
            <Text variant="footnote" weight={500} align="center" numberOfLines={2}>
              {c.name_ar}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
}

const TILE = 80;

const styles = StyleSheet.create({
  section: { gap: space[2] },
  row: { gap: space[2], paddingVertical: space[1] },
  tile: { width: TILE, alignItems: 'center', gap: space[2] },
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
