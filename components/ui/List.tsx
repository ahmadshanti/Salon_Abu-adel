import { ChevronLeft } from 'lucide-react-native';
import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { haptics, type HapticKind } from '../../lib/haptics';
import { colors, hairline, layout, radius, space, ui } from '../../lib/theme';
import { Text } from './Text';

/*
  Inset grouped lists, as in iOS Settings: a white group with rounded corners on the off-white ground, rows split by
  hairlines that start after the icon, an optional title above the group and a note under it. Rows highlight while
  pressed (iOS rows don't shrink) and end with a chevron when they open something; the chevron points left, the way
  forward in Arabic.
*/

export function ListGroup({
  title,
  footer,
  children,
  icons,
}: {
  title?: string;
  footer?: string;
  children: ReactNode;
  /** The rows have icon tiles: the hairlines start after them. */
  icons?: boolean;
}) {
  const rows = Children.toArray(children).filter(isValidElement);
  const inset = layout.cardPadding + (icons ? layout.iconTile + space[3] : 0);
  return (
    <View style={styles.group}>
      {title && (
        <Text variant="footnote" tone="muted" weight={500} style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      )}
      <View style={styles.card}>
        {rows.map((row, i) => (
          <Fragment key={row.key ?? i}>
            {i > 0 && <View style={[styles.separator, { marginStart: inset }]} />}
            {row}
          </Fragment>
        ))}
      </View>
      {footer && (
        <Text variant="footnote" tone="muted" style={styles.footer}>
          {footer}
        </Text>
      )}
    </View>
  );
}

export function ListRow({
  title,
  subtitle,
  value,
  icon,
  onPress,
  chevron,
  destructive,
  trailing,
  haptic = 'light',
  accessibilityLabel,
  accessibilityHint,
}: {
  title: string;
  subtitle?: string;
  /** Muted text at the end («قلقيلية», «2 ظهراً»). */
  value?: string;
  /** A 18pt icon, drawn in a green tile. */
  icon?: ReactNode;
  onPress?: () => void;
  /** Default: shown when the row opens something. */
  chevron?: boolean;
  /** Red title (deleting the account). */
  destructive?: boolean;
  /** Anything else at the end (a switch, a badge). */
  trailing?: ReactNode;
  haptic?: HapticKind;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}) {
  const showChevron = chevron ?? !!onPress;
  const body = (
    <>
      {icon && <View style={styles.tile}>{icon}</View>}
      <View style={styles.texts}>
        <Text variant="body" tone={destructive ? 'destructive' : 'ink'} numberOfLines={1}>
          {title}
        </Text>
        {subtitle && (
          <Text variant="footnote" tone="muted" numberOfLines={2}>
            {subtitle}
          </Text>
        )}
      </View>
      {value && (
        <Text variant="callout" tone="muted" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      )}
      {trailing}
      {showChevron && <ChevronLeft size={20} color={colors.lineStrong} strokeWidth={2.25} />}
    </>
  );
  const rowStyle = [styles.row, { minHeight: icon ? layout.rowWithIcon : layout.row }];
  if (!onPress) {
    return (
      <View style={rowStyle} accessible accessibilityLabel={accessibilityLabel ?? [title, subtitle, value].filter(Boolean).join('، ')}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => {
        haptics[haptic]();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, value].filter(Boolean).join('، ')}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [rowStyle, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: space[2] },
  title: { paddingHorizontal: layout.cardPadding },
  footer: { paddingHorizontal: layout.cardPadding },
  card: {
    backgroundColor: ui.card,
    borderRadius: radius.md,
    borderWidth: hairline,
    borderColor: ui.separator,
    overflow: 'hidden',
  },
  separator: { height: hairline, backgroundColor: ui.separator },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[2],
    paddingHorizontal: layout.cardPadding,
  },
  pressed: { backgroundColor: ui.fill },
  tile: {
    width: layout.iconTile,
    height: layout.iconTile,
    borderRadius: radius.pill,
    backgroundColor: ui.iconTile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
  value: { flexShrink: 1, maxWidth: '50%' },
});
