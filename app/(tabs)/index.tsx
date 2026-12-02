import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatWhen } from '../../lib/bookings';
import { getAvailability, getBarbers, getCatalog, getServices, getWeek } from '../../lib/data';
import { formatPrice } from '../../lib/format';
import { hoursRows, openStatus } from '../../lib/salon';
import { useSession } from '../../lib/session';

/*
  TEMPORARY (step 2): a plain read-out of the data layer, to check on the phone that every public read works and
  that dates and times read right under Hermes. Step 3 replaces this screen with the real الرئيسية.
*/

type Check = { label: string; value: string; ok: boolean };

async function runChecks(): Promise<Check[]> {
  const [week, services, barbers, catalog] = await Promise.all([getWeek(), getServices(), getBarbers(), getCatalog()]);
  const checks: Check[] = [
    {
      label: 'الدوام',
      value: week ? `${openStatus(new Date(), week).label}\n${hoursRows(week).map((r) => `${r.days}: ${r.hours}`).join('\n')}` : 'تعذّر التحميل',
      ok: !!week,
    },
    {
      label: 'الخدمات',
      value: services ? services.map((s) => `${s.name_ar} ${formatPrice(s.price_ils)}`).join('\n') : 'تعذّر التحميل',
      ok: !!services,
    },
    { label: 'الحلاقين', value: barbers ? barbers.map((b) => b.name_ar).join('، ') : 'تعذّر التحميل', ok: !!barbers },
    {
      label: 'المنتجات',
      value: catalog
        ? `${catalog.categories.length} أقسام، ${catalog.products.length} منتج، ${catalog.products.filter((p) => p.stock_state === 'out').length} نفدت`
        : 'تعذّر التحميل',
      ok: !!catalog,
    },
  ];
  const service = services?.find((s) => s.bookable_online);
  const barber = barbers?.[0];
  if (service && barber) {
    const days = await getAvailability(service.id, barber.id);
    const first = days?.find((d) => d.slots.length)?.slots[0];
    checks.push({
      label: 'أول وقت فاضي',
      value: days ? (first ? `${service.name_ar} مع ${barber.name_ar}: ${formatWhen(first)}` : 'لا أوقات') : 'تعذّر التحميل',
      ok: !!days,
    });
  }
  return checks;
}

export default function HomeScreen() {
  const { session, loading } = useSession();
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    setChecks(await runChecks());
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}>
        <Text style={styles.title}>فحص البيانات (مؤقت)</Text>
        <Text style={styles.note}>الجلسة: {loading ? '…' : session ? 'مسجّل دخول' : 'زائر'}</Text>
        {checks?.map((c) => (
          <View key={c.label} style={styles.card}>
            <Text style={[styles.label, !c.ok && styles.bad]}>{c.ok ? '✓' : '✗'} {c.label}</Text>
            <Text style={styles.value}>{c.value}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 16, gap: 12 },
  title: { fontSize: 20, fontWeight: '700', color: '#1A1F1C', textAlign: 'right' },
  note: { fontSize: 14, color: '#5F6B64', textAlign: 'right' },
  card: { borderWidth: 1, borderColor: '#E3E8E4', borderRadius: 12, padding: 12, gap: 6 },
  label: { fontSize: 15, fontWeight: '700', color: '#3E7A5A', textAlign: 'right' },
  bad: { color: '#B42318' },
  value: { fontSize: 14, color: '#1A1F1C', textAlign: 'right', lineHeight: 22 },
});
