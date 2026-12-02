import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { formatPrice } from '../../lib/format';
import type { SalonService } from '../../lib/queries';
import { hairline, layout, radius, space, text, ui } from '../../lib/theme';
import { Button } from '../ui/Button';
import { ListGroup, ListRow } from '../ui/List';
import { PressableScale } from '../ui/PressableScale';
import { useScreenMargin } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Skeleton } from '../ui/Skeleton';
import { Text } from '../ui/Text';
import { SectionHeader } from './SectionHeader';

/*
  «الخدمات»: the services that are booked online as a row of small cards (name, minutes, price), each opening «احجز».
  «الكل» opens the whole price list in a sheet: the services, then the add-ons in their own group («إضافات تُطلب في
  الصالون مع خدمتك», the website's price board), and the red «احجز موعد» under them.
*/
export function ServicesRow({ services }: { services: SalonService[] }) {
  const margin = useScreenMargin();
  const [all, setAll] = useState(false);
  const bookable = services.filter((s) => s.bookable_online);
  const addons = services.filter((s) => !s.bookable_online);
  // احجز with this service chosen, on the next step (a new flow each tap).
  const book = (id?: string) =>
    router.navigate(id ? { pathname: '/booking', params: { service: id, at: String(Date.now()) } } : '/booking');

  return (
    <View style={styles.section}>
      <SectionHeader title="الخدمات والأسعار" onAll={() => setAll(true)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: margin }]}>
        {bookable.map((s) => (
              <PressableScale
                key={s.id}
                onPress={() => book(s.id)}
                haptic="light"
                accessibilityRole="button"
                accessibilityLabel={`${s.name_ar}، ${s.duration_min} دقيقة، ${formatPrice(s.price_ils)}`}
                accessibilityHint="احجز موعد"
                style={styles.card}
              >
                <Text variant="headline" numberOfLines={2}>
                  {s.name_ar}
                </Text>
                <View style={styles.foot}>
                  <Text variant="footnote" tone="muted">
                    {s.duration_min} دقيقة
                  </Text>
                  <Text variant="headline" tone="accent" tabular>
                    {formatPrice(s.price_ils)}
                  </Text>
                </View>
              </PressableScale>
        ))}
      </ScrollView>

      <Sheet
        visible={all}
        onClose={() => setAll(false)}
        title="الخدمات والأسعار"
        footer={
          <Button
            title="احجز موعد"
            variant="book"
            block
            onPress={() => {
              setAll(false);
              book();
            }}
          />
        }
      >
        <View style={styles.sheet}>
          <ListGroup>
            {bookable.map((s) => (
              <ListRow key={s.id} title={s.name_ar} subtitle={`${s.duration_min} دقيقة`} value={formatPrice(s.price_ils)} />
            ))}
          </ListGroup>
          {addons.length > 0 && (
            <ListGroup title="إضافات تُطلب في الصالون مع خدمتك">
              {addons.map((s) => (
                <ListRow key={s.id} title={s.name_ar} value={formatPrice(s.price_ils)} />
              ))}
            </ListGroup>
          )}
        </View>
      </Sheet>
    </View>
  );
}

/** The row's skeleton: the same title, three cards of the same size. */
export function ServicesRowSkeleton() {
  const margin = useScreenMargin();
  return (
    <View style={styles.section}>
      <SectionHeader title="الخدمات والأسعار" />
      <View style={[styles.row, styles.skeletonRow, { paddingHorizontal: margin }]}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} width={CARD} height={CARD_HEIGHT} style={styles.skeleton} />
        ))}
      </View>
    </View>
  );
}

const CARD = 148;
/** Two lines of name, the minutes and the price, whatever the name's length: the row never changes height. */
const CARD_HEIGHT = space[3] * 2 + text.headline.lineHeight * 3 + text.footnote.lineHeight + space[2];

const styles = StyleSheet.create({
  section: { gap: space[2] },
  row: { gap: layout.cardGap, paddingVertical: space[1] },
  card: {
    width: CARD,
    height: CARD_HEIGHT,
    padding: space[3],
    gap: space[2],
    justifyContent: 'space-between',
    borderRadius: radius.md,
    backgroundColor: ui.card,
    borderWidth: hairline,
    borderColor: ui.separator,
  },
  foot: { gap: 0 },
  skeleton: { borderRadius: radius.md, marginVertical: 0 },
  skeletonRow: { flexDirection: 'row', overflow: 'hidden' },
  sheet: { gap: space[6] },
});
