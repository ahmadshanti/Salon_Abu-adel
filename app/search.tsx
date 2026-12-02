import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ChevronLeft, Search, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandMark } from '../components/brand/BrandMark';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PressableScale } from '../components/ui/PressableScale';
import { useScreenMargin } from '../components/ui/Screen';
import { Text } from '../components/ui/Text';
import { formatPrice, productCount, productImageSrc } from '../lib/format';
import { refreshCatalog, useHome } from '../lib/home-store';
import type { ProductCard } from '../lib/queries';
import { cleanQuery, searchIndex } from '../lib/search';
import { shelfSearchIndex } from '../lib/shelf';
import { colors, hairline, layout, radius, space, text, TOUCH, ui } from '../lib/theme';

/*
  The products search (the website's SearchDialog, src/components/search/SearchDialog.tsx), as iOS's search screen: the
  field at the top with the keyboard up, «إلغاء» beside it. It searches the catalog already on the phone with the
  website's own rules (lib/search.ts: Arabic and English, «ال» and the hamza forms ignored, partial words, the name
  first), as the typing settles. Each result is a row: the photo, the name, the family or category, the price («نفدت
  الكمية» when out); a tap opens the product (back returns here, the words kept). Under the rows, «كل النتائج في
  المنتجات» opens the shelf with the search as a chip.
*/

/** A light pause before the list follows the typing (it searches in memory: only to keep it calm). */
const DEBOUNCE_MS = 120;

export default function SearchScreen() {
  const insets = useSafeAreaInsets();
  const margin = useScreenMargin();
  const { catalog } = useHome();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState('');
  const [term, setTerm] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setTerm(cleanQuery(query)), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]);

  const index = useMemo(() => (catalog ? shelfSearchIndex(catalog.products, catalog.categories) : null), [catalog]);
  const categoryName = useMemo(() => new Map(catalog?.categories.map((c) => [c.id, c.name_ar]) ?? []), [catalog]);
  const results = useMemo(() => (index && term ? searchIndex(index, term) : []), [index, term]);

  const typed = cleanQuery(query);
  const settled = typed === term;
  const status = !typed
    ? ''
    : catalog === null
      ? 'تعذّر البحث الآن.'
      : !index
        ? 'جارٍ التحميل…'
        : settled
          ? results.length
            ? `${productCount(results.length)} لـ «${term}»`
            : `لا توجد نتائج لـ «${term}»`
          : '';

  const cancel = () => (router.canGoBack() ? router.back() : router.replace('/products'));
  const showAll = () => {
    router.back();
    router.navigate({ pathname: '/products', params: { q: term } });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={[styles.bar, { paddingHorizontal: margin }]}>
        <View style={styles.field}>
          <Search size={18} color={colors.inkMuted} strokeWidth={2.25} />
          <TextInput
            ref={input}
            value={query}
            onChangeText={setQuery}
            autoFocus
            autoCorrect={false}
            autoCapitalize="none"
            spellCheck={false}
            returnKeyType="search"
            enterKeyHint="search"
            onSubmitEditing={() => term && results.length > 0 && showAll()}
            placeholder="اسم المنتج، العائلة، أو القسم"
            placeholderTextColor={colors.inkMuted}
            accessibilityLabel="ابحث عن منتج"
            style={styles.input}
            maxLength={80}
          />
          {query ? (
            <Pressable
              onPress={() => {
                setQuery('');
                input.current?.focus();
              }}
              hitSlop={space[2]}
              accessibilityRole="button"
              accessibilityLabel="امسح البحث"
              style={styles.clear}
            >
              <X size={12} color={colors.ground} strokeWidth={3} />
            </Pressable>
          ) : null}
        </View>
        <Button title="إلغاء" variant="plain" onPress={cancel} style={styles.cancel} />
      </View>

      <FlatList
        data={settled ? results : []}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.list, { paddingHorizontal: margin, paddingBottom: insets.bottom + space[6] }]}
        ListHeaderComponent={
          status ? (
            <Text variant="footnote" tone="muted" accessibilityLiveRegion="polite" style={styles.status}>
              {status}
            </Text>
          ) : undefined
        }
        renderItem={({ item, index: i }) => (
          <ResultRow
            product={item}
            meta={item.family_ar ?? categoryName.get(item.category_id) ?? null}
            first={i === 0}
            last={i === results.length - 1}
          />
        )}
        ListFooterComponent={
          settled && results.length > 0 ? (
            <Button title={`كل النتائج في المنتجات (${results.length})`} variant="secondary" block onPress={showAll} style={styles.all} />
          ) : undefined
        }
        ListEmptyComponent={
          !typed ? (
            <View style={styles.hint}>
              <Text variant="callout" tone="muted" align="center">
                ابحث بالعربي أو بالإنجليزي.
              </Text>
            </View>
          ) : catalog === null ? (
            <EmptyState title="تعذّر البحث الآن" action={{ title: 'أعد المحاولة', onPress: () => refreshCatalog() }} />
          ) : settled && index ? (
            <EmptyState
              title="ما لقينا شي"
              message="جرّب كلمة ثانية، أو تصفّح كل المنتجات."
              action={{ title: 'كل المنتجات', onPress: cancel }}
            />
          ) : undefined
        }
      />
    </View>
  );
}

function ResultRow({ product, meta, first, last }: { product: ProductCard; meta: string | null; first: boolean; last: boolean }) {
  const src = productImageSrc(product.image_path, 'sm');
  const out = product.stock_state === 'out';
  const price = out ? 'نفدت الكمية' : `${product.price_varies ? 'من ' : ''}${formatPrice(product.price_ils)}`;
  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/product/[slug]', params: { slug: product.slug } })}
      haptic="light"
      scaleTo={1}
      accessibilityRole="link"
      accessibilityLabel={[product.name_ar, meta, price].filter(Boolean).join('، ')}
      style={[styles.row, first && styles.rowFirst, last && styles.rowLast, !last && styles.rowLine]}
    >
      <View style={styles.thumb}>
        {src ? (
          <Image source={src} style={StyleSheet.absoluteFill} contentFit="contain" cachePolicy="memory-disk" transition={120} />
        ) : (
          <BrandMark kind="bottle" color={colors.lineStrong} height={28} />
        )}
      </View>
      <View style={styles.texts}>
        <Text variant="body" weight={500} numberOfLines={1}>
          {product.name_ar}
        </Text>
        {meta ? (
          <Text variant="footnote" tone="muted" numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
      </View>
      <Text variant="callout" weight={600} tabular style={out ? styles.out : styles.price}>
        {price}
      </Text>
      <ChevronLeft size={18} color={colors.lineStrong} strokeWidth={2.25} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.background },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: layout.navBar + space[2] },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    height: layout.compact,
    paddingHorizontal: space[3],
    borderRadius: radius.md,
    backgroundColor: ui.fill,
  },
  input: { flex: 1, ...text.body, lineHeight: undefined, color: colors.ink, textAlign: 'right', writingDirection: 'rtl', paddingVertical: 0 },
  clear: {
    width: space[5],
    height: space[5],
    borderRadius: radius.pill,
    backgroundColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: { paddingHorizontal: 0, minHeight: TOUCH },
  list: { paddingTop: space[2] },
  status: { paddingHorizontal: layout.cardPadding, paddingBottom: space[2] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[2],
    paddingHorizontal: layout.cardPadding,
    backgroundColor: ui.card,
  },
  rowFirst: { borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  rowLast: { borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
  rowLine: { borderBottomWidth: hairline, borderBottomColor: ui.separator },
  thumb: {
    width: space[12],
    height: space[12] + space[3],
    borderRadius: radius.md / 2,
    backgroundColor: colors.stage,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
  price: { color: colors.accentInk },
  out: { color: colors.inkMuted, fontSize: text.footnote.fontSize },
  hint: { paddingVertical: layout.sectionGap },
  all: { marginTop: layout.cardGap },
});
