import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Curtain } from '../../components/Curtain';
import { OpenNow } from '../../components/OpenNow';
import { SiteFooter } from '../../components/SiteFooter';
import { BrandMark } from '../../components/brand/BrandMark';
import { getServices, getWeek } from '../../lib/data';
import { formatPrice } from '../../lib/format';
import type { SalonService } from '../../lib/queries';
import { SALON, hoursRows, type Week } from '../../lib/salon';
import { colors, font, radius, space, type } from '../../lib/theme';
import { whatsappChatUrl } from '../../lib/whatsapp';

/*
  الرئيسية, the website's home page for a phone (src/app/(site)/page.tsx): the opening (the logo, the line, «احجز
  موعدك» and «تسوّق المنتجات»), «الصالون» with the price board and the hours with «مفتوح الآن», «الموقع», then the
  green band. Everything here works signed out.
*/

type Load<T> = { state: 'loading' } | { state: 'ready'; data: T } | { state: 'error' };

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [week, setWeek] = useState<Load<Week>>({ state: 'loading' });
  const [services, setServices] = useState<Load<SalonService[]>>({ state: 'loading' });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [w, s] = await Promise.all([getWeek(), getServices()]);
    setWeek(w ? { state: 'ready', data: w } : { state: 'error' });
    setServices(s ? { state: 'ready', data: s } : { state: 'error' });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const book = () => router.navigate('/booking');

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
    >
      {/* The opening: on `surface`, text only. */}
      <View style={[styles.hero, { paddingTop: insets.top + space[6] }]}>
        <BrandMark kind="logo" tone="mono" color={colors.accentInk} width={120} label="عدلي" />
        <AppText style={styles.heroTitle} accessibilityRole="header">
          حلاقة رجالية وعطور في قلقيلية.
        </AppText>
        <View style={styles.heroActions}>
          <Button variant="book" onPress={book}>
            احجز موعدك
          </Button>
          <Button variant="ghost" onPress={() => router.navigate('/products')}>
            تسوّق المنتجات
          </Button>
        </View>
      </View>

      {/* «الصالون»: the price board, then the hours. */}
      <Curtain sunk>
        <View style={styles.section}>
          <AppText style={type.displayLg} accessibilityRole="header">
            الصالون
          </AppText>
          <AppText style={[type.bodyLg, styles.muted]}>
            {SALON.name} ({SALON.owner}) للحلاقة الرجالية والعطور في {SALON.city}. العطور والكريمات التي تراها هنا هي ما
            نستعمله ونثق به.
          </AppText>

          <View style={styles.board}>
            <View style={styles.boardInner}>
              <AppText style={styles.boardTitle} accessibilityRole="header">
                الخدمات والأسعار
              </AppText>
              {services.state === 'loading' && <ActivityIndicator color={colors.accent} />}
              {services.state === 'error' && <AppText>تعذّر تحميل الخدمات الآن.</AppText>}
              {services.state === 'ready' && <PriceBoard services={services.data} />}
              <Button variant="book" onPress={book} style={styles.boardButton}>
                احجز موعد
              </Button>
            </View>
          </View>

          <View style={styles.hoursBlock}>
            <AppText style={type.title} accessibilityRole="header">
              ساعات الدوام
            </AppText>
            {week.state === 'loading' && <ActivityIndicator color={colors.accent} />}
            {week.state === 'error' && <AppText>تعذّر تحميل ساعات الدوام الآن.</AppText>}
            {week.state === 'ready' && (
              <>
                <OpenNow week={week.data} />
                <View>
                  {hoursRows(week.data).map((h) => (
                    <View key={h.days} style={styles.hoursRow}>
                      <AppText style={styles.hoursDays}>{h.days}</AppText>
                      <AppText style={styles.hoursValue}>{h.hours}</AppText>
                    </View>
                  ))}
                </View>
              </>
            )}
          </View>
        </View>
      </Curtain>

      {/* «الموقع»: the address, the map (opens Maps), WhatsApp. */}
      <Curtain>
        <View style={styles.section}>
          <AppText style={type.displayLg} accessibilityRole="header">
            الموقع
          </AppText>
          <AppText style={[type.bodyLg, styles.muted]}>{SALON.address ?? SALON.city}</AppText>
          <View style={styles.actions}>
            {SALON.mapUrl && (
              <Button variant="primary" onPress={() => Linking.openURL(SALON.mapUrl!)}>
                افتح في خرائط جوجل
              </Button>
            )}
            {/* Ghost on purpose, as on the website: the WhatsApp fill is kept for sending an order. */}
            <Button variant="ghost" onPress={() => Linking.openURL(whatsappChatUrl())}>
              تواصل على واتساب
            </Button>
          </View>
        </View>
      </Curtain>

      <SiteFooter />
    </ScrollView>
  );
}

/** name ........ price, as on a printed price list; add-ons under their own line. */
function PriceBoard({ services }: { services: SalonService[] }) {
  const bookable = services.filter((s) => s.bookable_online);
  const addons = services.filter((s) => !s.bookable_online);
  return (
    <>
      <View style={styles.prices}>
        {bookable.map((s) => (
          <PriceRow key={s.id} name={s.name_ar} minutes={s.duration_min} price={s.price_ils} />
        ))}
      </View>
      {addons.length > 0 && (
        <>
          <AppText style={styles.addonsTitle}>إضافات تُطلب في الصالون مع خدمتك</AppText>
          <View style={styles.prices}>
            {addons.map((s) => (
              <PriceRow key={s.id} name={s.name_ar} price={s.price_ils} small />
            ))}
          </View>
        </>
      )}
    </>
  );
}

function PriceRow({ name, minutes, price, small }: { name: string; minutes?: number | null; price: number; small?: boolean }) {
  const size = small ? 15 : 17;
  return (
    <View>
      <View style={styles.priceRow}>
        <AppText style={[styles.priceName, { fontSize: size, lineHeight: size * 1.5 }]}>{name}</AppText>
        <View style={styles.leader} />
        <AppText style={[styles.priceValue, { fontSize: size, lineHeight: size * 1.5 }]}>{formatPrice(price)}</AppText>
      </View>
      {minutes ? <AppText style={styles.minutes}>{minutes} دقيقة</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.surface },
  content: { flexGrow: 1 },
  hero: {
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[4],
    paddingBottom: space[8],
    backgroundColor: colors.surface,
  },
  heroTitle: { ...font(700), fontSize: 30, lineHeight: 30 * 1.35, textAlign: 'center', maxWidth: 340 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space[3], marginTop: space[2] },
  section: { paddingHorizontal: space[4], paddingVertical: space[16], gap: space[4] },
  muted: { color: colors.inkMuted },
  board: {
    marginTop: space[8],
    padding: space[1],
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.ground,
  },
  boardInner: {
    gap: space[6],
    paddingVertical: space[8],
    paddingHorizontal: space[6],
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md - space[1],
  },
  boardTitle: { ...font(700), fontSize: 24, lineHeight: 24 * 1.35, textAlign: 'center' },
  boardButton: { alignSelf: 'center' },
  prices: { gap: space[3] },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space[2] },
  priceName: { ...font(500), flexShrink: 1 },
  minutes: { ...type.caption, color: colors.inkMuted },
  leader: {
    flex: 1,
    minWidth: space[6],
    borderBottomWidth: 2,
    borderStyle: 'dotted',
    borderColor: colors.lineStrong,
    marginBottom: space[2],
  },
  priceValue: { ...font(600), flexShrink: 0 },
  addonsTitle: {
    ...type.label,
    ...font(400),
    paddingTop: space[4],
    borderTopWidth: 1,
    borderColor: colors.line,
    color: colors.inkMuted,
    textAlign: 'center',
  },
  hoursBlock: { marginTop: space[12], gap: space[3] },
  hoursRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: space[4],
    paddingVertical: space[2],
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  hoursDays: { flexShrink: 1 },
  hoursValue: { flexShrink: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3], marginTop: space[2] },
});
