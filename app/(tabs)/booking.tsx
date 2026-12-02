import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BookingFlow, type Barber, type Known, type Service } from '../../components/booking/BookingFlow';
import { ReminderCard } from '../../components/booking/ReminderCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { NavBar } from '../../components/ui/LargeHeader';
import { useScreenMargin } from '../../components/ui/Screen';
import { Skeleton } from '../../components/ui/Skeleton';
import { getBarbers, getMyProfile, getServices } from '../../lib/data';
import { remindForBooking } from '../../lib/reminders';
import { useSession } from '../../lib/session';
import { layout, space, ui } from '../../lib/theme';

/*
  احجز, the website's /booking, as a guided flow (components/booking/BookingFlow.tsx). Anyone can look at free times;
  booking itself needs an account. Services: bookable online with a duration (add-ons are asked for at the salon).
  A service card on الرئيسية opens this tab with ?service=<id>&at=<tap>: a new flow with that service chosen, on the
  next step. After a booking, «تم» (or leaving the tab) starts a new flow from the services.
*/

type Load = { state: 'loading' } | { state: 'ready'; services: Service[]; barbers: Barber[] } | { state: 'error' };

export default function BookingScreen() {
  const { session, loading } = useSession();
  const userId = session?.user.id ?? null;
  const params = useLocalSearchParams<{ service?: string; at?: string }>();
  const margin = useScreenMargin();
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

  const restart = useCallback(() => {
    booked.current = false;
    // The service from الرئيسية was for that flow only.
    router.setParams({ service: undefined, at: undefined });
    setFlowKey((k) => k + 1);
  }, []);

  useFocusEffect(
    useCallback(
      () => () => {
        if (booked.current) restart();
      },
      [restart],
    ),
  );

  if (data.state !== 'ready' || data.services.length === 0 || data.barbers.length === 0) {
    return (
      <View style={styles.root}>
        <NavBar title="احجز موعد" />
        {data.state === 'loading' ? (
          <View style={[styles.skeleton, { paddingHorizontal: margin }]}>
            <Skeleton width="80%" height={space[4]} />
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} height={layout.rowWithIcon + space[2]} />
            ))}
          </View>
        ) : data.state === 'error' ? (
          <EmptyState title="تعذّر تحميل المواعيد الآن" message="حاول مرة أخرى بعد قليل." action={{ title: 'أعد المحاولة', onPress: load }} />
        ) : (
          <EmptyState title="الحجز أونلاين غير متاح الآن" message="تواصل مع الصالون لتحجز." />
        )}
      </View>
    );
  }

  return (
    <BookingFlow
      key={`${flowKey}|${params.service ?? ''}|${params.at ?? ''}`}
      services={data.services}
      barbers={data.barbers}
      known={known}
      initialServiceId={params.service ?? null}
      onBooked={(b) => {
        booked.current = true;
        // Reminders already on: this booking's is scheduled now (step 4; the card asks otherwise).
        void remindForBooking(b);
      }}
      afterBooking={(b) => <ReminderCard booking={b} />}
      onDone={() => {
        restart();
        router.navigate('/');
      }}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.background },
  skeleton: { gap: space[3], paddingTop: space[4] },
});
