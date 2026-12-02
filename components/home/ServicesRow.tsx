import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { formatPrice } from '../../lib/format';
import type { SalonService } from '../../lib/queries';
import { hairline, layout, radius, space, ui } from '../../lib/theme';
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
export function ServicesRow({ services }: { services: SalonService[] | null | 'loading' }) {
  const margin = useScreenMargin();
  const [all, setAll] = useState(false);
  const bookable = Array.isArray(services) ? services.filter((s) => s.bookable_online) : [];
  const addons = Array.isArray(services) ? services.filter((s) => !s.bookable_online) : [];
  const book = () => router.navigate('/booking');

  if (services === null) return null;
  return (
    <View style={styles.section}>
      <SectionHeader title="الخدمات والأسعار" onAll={services === 'loading' ? undefined : () => setAll(true)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: margin }]}>
        {services === 'loading'
          ? [0, 1, 2].map((i) => <Skeleton key={i} width={CARD} height={108} style={styles.skeleton} />)
          : bookable.map((s) => (
              <PressableScale
                key={s.id}
                onPress={book}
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

const CARD = 148;

const styles = StyleSheet.create({
  section: { gap: space[2] },
  row: { gap: layout.cardGap, paddingVertical: space[1] },
  card: {
    width: CARD,
    minHeight: 108,
    padding: space[3],
    gap: space[2],
    justifyContent: 'space-between',
    borderRadius: radius.md,
    backgroundColor: ui.card,
    borderWidth: hairline,
    borderColor: ui.separator,
  },
  foot: { gap: 0 },
  skeleton: { borderRadius: radius.md },
  sheet: { gap: space[6] },
});
