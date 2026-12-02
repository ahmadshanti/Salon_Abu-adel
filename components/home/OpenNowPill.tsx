import { ChevronLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { hoursRows, openStatus, type Week } from '../../lib/salon';
import { colors, hairline, layout, radius, space, ui } from '../../lib/theme';
import { ListGroup, ListRow } from '../ui/List';
import { PressableScale } from '../ui/PressableScale';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';

/*
  «مفتوح الآن، يغلق 10 مساءً» as a pill under the greeting (green dot when open), refreshed every 30 seconds, in the
  salon's time zone (lib/salon openStatus). A tap opens the week's hours in a sheet, days with the same hours on one
  row, as on the website.
*/
export function OpenNowPill({ week }: { week: Week }) {
  const [now, setNow] = useState(() => new Date());
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  const status = openStatus(now, week);

  return (
    <>
      <PressableScale
        onPress={() => setOpen(true)}
        haptic="light"
        accessibilityRole="button"
        accessibilityLabel={status.label}
        accessibilityHint="ساعات الدوام"
        style={styles.pill}
      >
        <View style={[styles.dot, status.open ? styles.dotOpen : styles.dotClosed]} />
        <Text variant="callout" weight={500} tone={status.open ? 'ink' : 'muted'} numberOfLines={1} style={styles.label}>
          {status.label}
        </Text>
        <ChevronLeft size={16} color={colors.inkMuted} strokeWidth={2} />
      </PressableScale>

      <Sheet visible={open} onClose={() => setOpen(false)} title="ساعات الدوام">
        <View style={styles.sheet}>
          <View style={styles.now}>
            <View style={[styles.dot, status.open ? styles.dotOpen : styles.dotClosed]} />
            <Text variant="callout" tone={status.open ? 'ink' : 'muted'}>
              {status.label}
            </Text>
          </View>
          <ListGroup>
            {hoursRows(week).map((h) => (
              <ListRow key={h.days} title={h.hours} subtitle={h.days} />
            ))}
          </ListGroup>
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: layout.compact,
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
    backgroundColor: ui.card,
    borderWidth: hairline,
    borderColor: ui.separator,
  },
  label: { flexShrink: 1 },
  dot: { width: space[2], height: space[2], borderRadius: radius.pill },
  dotOpen: { backgroundColor: colors.accent },
  dotClosed: { borderWidth: 1, borderColor: colors.inkMuted },
  sheet: { gap: space[4], paddingBottom: space[4] },
  now: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
});
