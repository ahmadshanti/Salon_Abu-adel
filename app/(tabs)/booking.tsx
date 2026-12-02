import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { BookingFlow, type Barber, type Known, type Service } from '../../components/booking/BookingFlow';
import { getBarbers, getMyProfile, getServices } from '../../lib/data';
import { useSession } from '../../lib/session';
import { colors, font, radius, space } from '../../lib/theme';

/*
  احجز, the website's /booking: the title and its line beside the shears (one still picture,
  public/shears/v2/f000.webp), then the flow. Anyone can look at free times; booking itself needs an account.
  Services: bookable online with a duration (add-ons are asked for at the salon).
*/

type Load = { state: 'loading' } | { state: 'ready'; services: Service[]; barbers: Barber[] } | { state: 'error' };

export default function BookingScreen() {
  const insets = useSafeAreaInsets();
  const { session, loading } = useSession();
  const userId = session?.user.id ?? null;
  const [data, setData] = useState<Load>({ state: 'loading' });
  const [known, setKnown] = useState<Known | undefined>(undefined);
  // A new flow each time the tab is left after a booking: coming back starts from the services.
  const [flowKey, setFlowKey] = useState(0);
  const booked = useRef(false);

  const load = useCallback(async () => {
    setData({ state: 'loading' });
    const [services, barbers] = await Promise.all([getServices(), getBarbers()]);
    if (!services || !barbers) return setData({ state: 'error' });
    setData({
      state: 'ready',
      services: services
        .filter((s) => s.bookable_online && s.duration_min)
        .map((s) => ({ id: s.id, name_ar: s.name_ar, price_ils: s.price_ils, duration_min: s.duration_min! })),
      barbers,
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // The account's name and number for «بياناتك»: read when signed in (undefined until known).
  useEffect(() => {
    if (loading) return;
    if (!userId) return setKnown(null);
    let live = true;
    setKnown(undefined);
    getMyProfile(userId).then((p) => {
      if (live) setKnown({ userId, full_name: p?.full_name ?? null, phone: p?.phone ?? null });
    });
    return () => {
      live = false;
    };
  }, [loading, userId]);

  useFocusEffect(
    useCallback(
      () => () => {
        if (booked.current) {
          booked.current = false;
          setFlowKey((k) => k + 1);
        }
      },
      [],
    ),
  );

  const header = (
    <View style={[styles.head, { paddingTop: insets.top + space[8] }]}>
      <View style={styles.headText}>
        <AppText style={styles.title} accessibilityRole="header">
          احجز موعد
        </AppText>
        <AppText style={styles.lede}>اختر الخدمة والحلاق والوقت. التثبيت فوري، وتلغي من حسابك حتى ساعتين قبل الموعد.</AppText>
      </View>
      <Image source={require('../../assets/images/shears.webp')} style={styles.shears} contentFit="contain" accessible={false} />
    </View>
  );

  if (data.state !== 'ready' || data.services.length === 0 || data.barbers.length === 0) {
    return (
      <View style={[styles.root, styles.pad]}>
        {header}
        {data.state === 'loading' ? (
          <ActivityIndicator color={colors.accent} style={styles.loading} />
        ) : (
          <View style={styles.empty} accessibilityRole={data.state === 'error' ? 'alert' : undefined}>
            <AppText style={styles.emptyText}>
              {data.state === 'error'
                ? 'تعذّر تحميل المواعيد الآن. حاول مرة أخرى بعد قليل.'
                : 'الحجز أونلاين غير متاح الآن. تواصل مع الصالون لتحجز.'}
            </AppText>
            {data.state === 'error' && (
              <Button variant="ghost" onPress={load}>
                أعد المحاولة
              </Button>
            )}
          </View>
        )}
      </View>
    );
  }

  return (
    <BookingFlow
      key={flowKey}
      services={data.services}
      barbers={data.barbers}
      known={known}
      header={header}
      bottomInset={0}
      onBooked={() => (booked.current = true)}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  pad: { paddingHorizontal: space[4] },
  // The title and its line at the start, the shears at the end.
  head: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  headText: { flex: 1, minWidth: 0 },
  title: { ...font(700), fontSize: 30, lineHeight: 30 * 1.35 },
  lede: { marginTop: space[2], fontSize: 15, lineHeight: 15 * 1.7, color: colors.inkMuted },
  shears: { width: 120, aspectRatio: 494 / 744 },
  loading: { marginTop: space[16] },
  empty: {
    alignItems: 'center',
    gap: space[4],
    marginTop: space[8],
    paddingVertical: space[12],
    paddingHorizontal: space[4],
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.line,
    borderRadius: radius.md,
  },
  emptyText: { color: colors.inkMuted, textAlign: 'center' },
});
