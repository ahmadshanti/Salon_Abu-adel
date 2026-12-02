import { Check, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { useEffect, useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { productCount } from '../../lib/format';
import type { Category } from '../../lib/queries';
import { PRICE_BANDS, PRICE_LABELS, SORT_LABELS, SORTS, sheetFilterCount, type ShelfFilters } from '../../lib/shelf';
import { colors, hairline, layout, radius, space, TOUCH, ui } from '../../lib/theme';
import { CategoryIcon } from '../CategoryIcon';
import { Button } from '../ui/Button';
import { ListGroup, ListRow } from '../ui/List';
import { PressableScale } from '../ui/PressableScale';
import { useScreenMargin } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Skeleton } from '../ui/Skeleton';
import { Text } from '../ui/Text';

/*
  المنتجات' bar, sticky under the navigation bar while the shelf scrolls: two rows of chips.
    1. The categories («الكل» first), each with its icon and count: exactly one chosen (green). The chosen one
       scrolls into view.
    2. The order and filters: «ترتيب وفلترة» (the sheet below, with a count of what it holds), then «خصومات» and
       «وصل حديثاً» as toggles, then the search or the campaign the shelf was opened with, as chips that take it off.
*/

export type ShelfCategory = Category & { count: number };

type Shared = {
  filters: ShelfFilters;
  onChange: (patch: Partial<ShelfFilters>) => void;
};

export function ShelfBar({
  categories,
  total,
  chosen,
  onChoose,
  campaignName,
  onOpenSheet,
  filters,
  onChange,
}: Shared & {
  categories: ShelfCategory[];
  /** Every product (the «الكل» count). */
  total: number;
  /** The chosen category's id; null: «الكل». */
  chosen: string | null;
  onChoose: (id: string | null) => void;
  campaignName: string | null;
  onOpenSheet: () => void;
}) {
  const margin = useScreenMargin();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef(new Map<string, number>());

  useEffect(() => {
    const x = offsets.current.get(chosen ?? 'all');
    if (x !== undefined) scroller.current?.scrollTo({ x: Math.max(0, x - margin), animated: true });
  }, [chosen, margin]);

  const inSheet = sheetFilterCount(filters);
  return (
    <View style={styles.bar}>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.row, { paddingHorizontal: margin }]}
        accessibilityRole="tablist"
      >
        {[{ id: null, slug: 'all', name_ar: 'الكل', count: total, icon: 'all' } as const, ...categories].map((c) => (
          <View key={c.id ?? 'all'} onLayout={(e) => offsets.current.set(c.id ?? 'all', e.nativeEvent.layout.x)}>
            <ShelfChip
              label={c.name_ar}
              count={c.count}
              icon={c.icon}
              selected={c.id === chosen}
              role="tab"
              onPress={() => onChoose(c.id)}
            />
          </View>
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: margin }]}>
        <ShelfChip
          label="ترتيب وفلترة"
          count={inSheet || undefined}
          lead={<SlidersHorizontal size={16} color={inSheet ? colors.onAccent : colors.ink} strokeWidth={2} />}
          selected={inSheet > 0}
          onPress={onOpenSheet}
          accessibilityLabel={inSheet ? `ترتيب وفلترة، ${inSheet}` : 'ترتيب وفلترة'}
        />
        <ShelfChip label="خصومات" selected={filters.offers} toggle onPress={() => onChange({ offers: !filters.offers })} />
        <ShelfChip label="وصل حديثاً" selected={filters.fresh} toggle onPress={() => onChange({ fresh: !filters.fresh })} />
        {filters.q ? (
          <ShelfChip
            label={`«${filters.q}»`}
            lead={<Search size={14} color={colors.accentInk} strokeWidth={2.25} />}
            removable
            onPress={() => onChange({ q: '' })}
            accessibilityLabel={`البحث: ${filters.q}، أزله`}
          />
        ) : null}
        {filters.campaign ? (
          <ShelfChip
            label={campaignName ?? 'العرض'}
            removable
            onPress={() => onChange({ campaign: null })}
            accessibilityLabel={`${campaignName ?? 'العرض'}، أزل الفلتر`}
          />
        ) : null}
      </ScrollView>
    </View>
  );
}

/** The bar while the catalog loads: the same two rows. */
export function ShelfBarSkeleton() {
  const margin = useScreenMargin();
  return (
    <View style={[styles.bar, styles.skeleton, { paddingHorizontal: margin }]}>
      <View style={styles.skeletonRow}>
        {[72, 96, 88, 104].map((w, i) => (
          <Skeleton key={i} width={w} height={layout.compact} round />
        ))}
      </View>
      <View style={styles.skeletonRow}>
        {[112, 76, 92].map((w, i) => (
          <Skeleton key={i} width={w} height={layout.compact} round />
        ))}
      </View>
    </View>
  );
}

function ShelfChip({
  label,
  count,
  icon,
  lead,
  selected = false,
  toggle,
  removable,
  role,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  count?: number;
  /** A category's icon name. */
  icon?: string | null;
  lead?: React.ReactNode;
  selected?: boolean;
  /** On and off (a check while on). */
  toggle?: boolean;
  /** The search or the campaign: green wash with ×, a tap takes it off. */
  removable?: boolean;
  role?: 'tab';
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const tint = selected ? colors.onAccent : removable ? colors.accentInk : colors.ink;
  return (
    <PressableScale
      onPress={onPress}
      haptic="selection"
      hitSlop={(TOUCH - layout.compact) / 2}
      accessibilityRole={role ?? (toggle ? 'togglebutton' : 'button')}
      accessibilityState={role ? { selected } : toggle ? { checked: selected } : undefined}
      accessibilityLabel={accessibilityLabel ?? (count !== undefined ? `${label}، ${productCount(count)}` : label)}
      style={[styles.chip, selected && styles.chipOn, removable && styles.chipRemovable]}
    >
      {toggle && selected ? <Check size={14} color={tint} strokeWidth={2.75} /> : null}
      {lead}
      {icon ? <CategoryIcon name={icon} size={16} color={tint} /> : null}
      <Text variant="footnote" weight={500} style={{ color: tint }} numberOfLines={1}>
        {label}
      </Text>
      {count !== undefined ? (
        <Text variant="caption" weight={500} tabular style={{ color: selected ? colors.onAccent : colors.inkMuted }}>
          {count}
        </Text>
      ) : null}
      {removable ? <X size={14} color={tint} strokeWidth={2.5} /> : null}
    </PressableScale>
  );
}

/**
 * «ترتيب وفلترة»: the website's shelf sheet. The order (one of five), the price band and «المتوفر فقط», applied as they
 * are chosen (the shelf behind updates); «اعرض» closes, «امسح» takes them all off.
 */
export function ShelfSheet({
  visible,
  onClose,
  filters,
  onChange,
  count,
}: Shared & { visible: boolean; onClose: () => void; count: number }) {
  const inSheet = sheetFilterCount(filters);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="ترتيب وفلترة"
      footer={
        <>
          <Button title={count ? `اعرض ${productCount(count)}` : 'ما في منتجات بهالاختيار'} block disabled={!count} onPress={onClose} />
          {inSheet > 0 && (
            <Button
              title="امسح الترتيب والفلترة"
              variant="plain"
              onPress={() => onChange({ sort: 'default', price: null, stock: false })}
            />
          )}
        </>
      }
    >
      <ListGroup title="الترتيب">
        {SORTS.map((s) => (
          <ListRow
            key={s}
            title={SORT_LABELS[s]}
            haptic="selection"
            chevron={false}
            trailing={filters.sort === s ? <Check size={20} color={colors.accentInk} strokeWidth={2.5} /> : null}
            onPress={() => onChange({ sort: s })}
            accessibilityLabel={`${SORT_LABELS[s]}${filters.sort === s ? '، مختار' : ''}`}
          />
        ))}
      </ListGroup>
      <ListGroup title="السعر">
        {[null, ...PRICE_BANDS].map((b) => (
          <ListRow
            key={b ?? 'any'}
            title={b ? PRICE_LABELS[b] : 'أي سعر'}
            haptic="selection"
            chevron={false}
            trailing={filters.price === b ? <Check size={20} color={colors.accentInk} strokeWidth={2.5} /> : null}
            onPress={() => onChange({ price: b })}
            accessibilityLabel={`${b ? PRICE_LABELS[b] : 'أي سعر'}${filters.price === b ? '، مختار' : ''}`}
          />
        ))}
      </ListGroup>
      <ListGroup>
        <ListRow
          title="المتوفر فقط"
          chevron={false}
          trailing={
            <Switch
              value={filters.stock}
              onValueChange={(on) => onChange({ stock: on })}
              trackColor={{ true: colors.accent, false: ui.fill }}
              accessibilityLabel="المتوفر فقط"
            />
          }
        />
      </ListGroup>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: space[2],
    paddingVertical: space[2],
    backgroundColor: ui.background,
  },
  row: { gap: space[2], alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    minHeight: layout.compact,
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
    borderWidth: hairline,
    borderColor: colors.lineStrong,
    backgroundColor: ui.card,
  },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipRemovable: { backgroundColor: colors.accentWash, borderColor: colors.accentWash },
  skeleton: { overflow: 'hidden' },
  skeletonRow: { flexDirection: 'row', gap: space[2] },
});
