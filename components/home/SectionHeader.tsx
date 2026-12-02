import { StyleSheet, View } from 'react-native';
import { space, TOUCH } from '../../lib/theme';
import { Button } from '../ui/Button';
import { useScreenMargin } from '../ui/Screen';
import { Text } from '../ui/Text';

/**
 * A section's title on الرئيسية: the title, its count when it has one (muted, beside it), and «الكل» at the end.
 * `tone="band"`: white, on the green band.
 */
export function SectionHeader({
  title,
  count,
  onAll,
  allLabel = 'الكل',
  inset = true,
  onBand,
}: {
  title: string;
  count?: number;
  onAll?: () => void;
  allLabel?: string;
  /** The screen's side margin (off when the caller already has it). */
  inset?: boolean;
  onBand?: boolean;
}) {
  const margin = useScreenMargin();
  return (
    <View style={[styles.row, inset && { paddingHorizontal: margin }]}>
      <View style={styles.titles}>
        <Text variant="title" tone={onBand ? 'onAccent' : 'ink'} accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        {count != null && (
          <Text variant="callout" tone={onBand ? 'onAccent' : 'muted'} tabular style={onBand && styles.bandMuted}>
            {String(count)}
          </Text>
        )}
      </View>
      {onAll && <Button title={allLabel} variant="plain" size="small" onPress={onAll} accessibilityLabel={`${allLabel}: ${title}`} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[3], minHeight: TOUCH },
  titles: { flexDirection: 'row', alignItems: 'baseline', gap: space[2], flexShrink: 1 },
  title: { flexShrink: 1 },
  bandMuted: { opacity: 0.8 },
});
