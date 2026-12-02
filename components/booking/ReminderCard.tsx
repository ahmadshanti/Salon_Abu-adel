import { Bell } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import type { PlacedBooking } from '../../lib/bookings';
import { canRemind, remindForBooking, supported, turnRemindersOff, turnRemindersOn, useReminders } from '../../lib/reminders';
import { colors, hairline, layout, radius, space, ui } from '../../lib/theme';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

/*
  On the booking's success screen (step 4). Never answered: «بدك نذكّرك قبل موعدك بنص ساعة؟» with «ذكّرني» (then iOS's
  prompt) and «لا شكراً» (remembered, never asked again). Already on: one quiet line that this booking has its
  reminder. Nothing when the booking is under 30 minutes away, when the answer was no, or on the web.
*/

export function ReminderCard({ booking }: { booking: PlacedBooking }) {
  const { choice, permission, loaded } = useReminders();
  // What this card has shown since it appeared: the question stays answered here even as the store changes.
  const [answer, setAnswer] = useState<'asking' | 'on' | 'denied' | 'off' | null>(null);

  if (!supported || !loaded || !canRemind(booking)) return null;

  if (answer === null && choice === null) {
    return (
      <View style={styles.card}>
        <Head title="بدك نذكّرك قبل موعدك بنص ساعة؟" />
        <View style={styles.actions}>
          <Button
            title="ذكّرني"
            variant="primary"
            size="small"
            haptic="success"
            onPress={async () => {
              setAnswer('asking');
              const p = await turnRemindersOn();
              if (p === 'granted') {
                await remindForBooking(booking);
                setAnswer('on');
              } else setAnswer('denied');
            }}
          />
          <Button
            title="لا شكراً"
            variant="plain"
            size="small"
            onPress={() => {
              setAnswer('off');
              void turnRemindersOff();
            }}
          />
        </View>
      </View>
    );
  }

  if (answer === 'asking') return null;

  if (answer === 'denied' || (answer === null && choice === 'on' && permission === 'denied')) {
    return (
      <View style={styles.card}>
        <Head title="الإشعارات مقفلة لهالتطبيق" />
        <Text variant="footnote" tone="muted">
          شغّلها من إعدادات الآيفون عشان نذكّرك قبل موعدك بنص ساعة.
        </Text>
        <Button title="افتح الإعدادات" variant="plain" size="small" onPress={() => Linking.openSettings().catch(() => {})} style={styles.start} />
      </View>
    );
  }

  if (answer === 'on' || (answer === null && choice === 'on' && permission === 'granted')) {
    return (
      <View style={[styles.card, styles.row]} accessibilityLiveRegion="polite">
        <Tile />
        <Text variant="callout" style={styles.grow}>
          بنذكّرك قبل موعدك بنص ساعة.
        </Text>
      </View>
    );
  }

  return null;
}

function Tile() {
  return (
    <View style={styles.tile}>
      <Bell size={18} color={colors.accentInk} strokeWidth={2.25} />
    </View>
  );
}

function Head({ title }: { title: string }) {
  return (
    <View style={styles.row}>
      <Tile />
      <Text variant="headline" style={styles.grow}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space[2],
    padding: layout.cardPadding,
    borderRadius: radius.md,
    borderWidth: hairline,
    borderColor: ui.separator,
    backgroundColor: ui.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  grow: { flex: 1 },
  tile: {
    width: layout.iconTile,
    height: layout.iconTile,
    borderRadius: radius.md - space[1],
    backgroundColor: ui.iconTile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: space[1] },
  start: { alignSelf: 'flex-start', marginStart: -space[2] },
});
