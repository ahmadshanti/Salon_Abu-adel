import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { BrandMark } from '../../components/brand/BrandMark';
import { BookingHero, type HeroState } from '../../components/home/BookingHero';
import { CategoryTiles } from '../../components/home/CategoryTiles';
import { ChairGallery } from '../../components/home/ChairGallery';
import { OpenNowPill } from '../../components/home/OpenNowPill';
import { CampaignRail, ProductRail } from '../../components/home/ProductRail';
import { SalonSection } from '../../components/home/SalonSection';
import { ServicesMarquee } from '../../components/home/ServicesMarquee';
import { ServicesRow } from '../../components/home/ServicesRow';
import { Button } from '../../components/ui/Button';
import { CartButton } from '../../components/ui/CartButton';
import { LargeTitle, NavBar, useCollapsingHeader } from '../../components/ui/LargeHeader';
import { useScreenMargin } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';
import { getCatalog, getGallery, getServices, getWeek } from '../../lib/data';
import { myFirstName, myNextBooking, nextFreeTime } from '../../lib/home';
import { campaignRail, newRail, offersRail } from '../../lib/home-rails';
import { categoryTiles, GALLERY_MIN, rowItems, type Catalog, type GalleryItem, type SalonService } from '../../lib/queries';
import type { Week } from '../../lib/salon';
import { useSession } from '../../lib/session';
import { colors, layout, space, ui } from '../../lib/theme';

/*
  الرئيسية (design pass D3). A compact bar (the seal, «عدلي», the cart), the greeting as the large title with the
  open-now pill under it, then in this order: the booking card (the coming booking, or the next free time), the
  services, the services band, the categories, the campaign's row when one runs, «خصومات», «وصل حديثاً», «زباينا
  المرتّبين» (the most room), «الصالون» with the map and the ways to reach it. No footer: the credit is in حسابي.

  Everything reads as a guest but the greeting's name and the coming booking. The screen is mounted only when the
  launch logo starts to leave (app/_layout.tsx), so its loading never competes with the drawing.
*/

type Load<T> = T | 'loading' | null;

export default function HomeScreen() {
  const { session, loading: sessionLoading } = useSession();
  const userId = session?.user.id ?? null;
  const margin = useScreenMargin();
  const { height: screenH } = useWindowDimensions();
  const { scrollY, onScroll } = useCollapsingHeader();

  const [week, setWeek] = useState<Load<Week>>('loading');
  const [services, setServices] = useState<Load<SalonService[]>>('loading');
  const [catalog, setCatalog] = useState<Load<Catalog>>('loading');
  const [gallery, setGallery] = useState<Load<GalleryItem[]>>('loading');
  const [name, setName] = useState<string | null>(null);
  const [hero, setHero] = useState<HeroState>({ kind: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const [focused, setFocused] = useState(true);
  const [galleryInView, setGalleryInView] = useState(false);

  const load = useCallback(async () => {
    const [w, s, c, g] = await Promise.all([getWeek(), getServices(), getCatalog(), getGallery()]);
    setWeek(w);
    setServices(s);
    setCatalog(c);
    setGallery(g);
    return s;
  }, []);

  /** The greeting's name and the first card: the coming booking when signed in and there is one, else the next free time. */
  const loadPersonal = useCallback(
    async (list: SalonService[] | null) => {
      if (userId) {
        const [first, booking] = await Promise.all([myFirstName(userId), myNextBooking(userId)]);
        setName(first);
        if (booking) return setHero({ kind: 'booking', booking });
      } else setName(null);
      setHero({ kind: 'free', at: list ? await nextFreeTime(list) : null });
    },
    [userId],
  );

  useEffect(() => {
    load();
  }, [load]);

  // Again each time the tab shows (a booking made or cancelled since), once the session is known and the services are in.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      if (!sessionLoading && services !== 'loading') loadPersonal(services);
      return () => setFocused(false);
    }, [sessionLoading, services, loadPersonal]),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    const s = await load();
    await loadPersonal(s);
    setRefreshing(false);
  }, [load, loadPersonal]);

  // «زباينا المرتّبين» plays only while it is on screen.
  const galleryTop = useSharedValue(-1);
  const galleryHeight = useSharedValue(0);
  useAnimatedReaction(
    () => {
      if (galleryTop.value < 0) return false;
      const top = galleryTop.value - scrollY.value;
      return top < screenH * 0.7 && top + galleryHeight.value > screenH * 0.3;
    },
    (seen, was) => {
      if (seen !== was) scheduleOnRN(setGalleryInView, seen);
    },
    [screenH],
  );

  const data = catalog !== 'loading' ? catalog : null;
  const tiles = useMemo(() => (data ? categoryTiles(data) : []), [data]);
  const campaign = data?.campaigns[0] ?? null;
  const galleryItems = Array.isArray(gallery) && rowItems(gallery).length >= GALLERY_MIN ? gallery : null;
  const failed = week === null || services === null || catalog === null;
  const shop = (params: Record<string, string>) => router.navigate({ pathname: '/products', params });

  return (
    <View style={styles.root}>
      <NavBar
        scrollY={scrollY}
        leading={
          <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="عدلي">
            <BrandMark kind="seal" width={28} />
            <Text variant="headline" weight={700} tone="accent">
              عدلي
            </Text>
          </View>
        }
        trailing={<CartButton />}
      />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
        contentContainerStyle={styles.content}
      >
        <LargeTitle
          title={name ? `أهلاً ${name}` : 'أهلاً بك'}
          scrollY={scrollY}
          subtitle={week && week !== 'loading' ? <OpenNowPill week={week} /> : <View style={styles.pillSpace} />}
        />

        <View style={[styles.stack, { paddingHorizontal: margin }]}>
          <BookingHero state={hero} />
          {failed && (
            <View style={styles.failed}>
              <Text variant="callout" tone="muted" align="center">
                تعذّر تحميل بعض الأقسام الآن.
              </Text>
              <Button title="أعد المحاولة" variant="secondary" size="small" onPress={refresh} />
            </View>
          )}
        </View>

        <ServicesRow services={services} />

        {Array.isArray(services) && <ServicesMarquee names={services.map((s) => s.name_ar)} />}

        {tiles.length > 0 && <CategoryTiles categories={tiles} />}

        {data && campaign && (
          <CampaignRail
            campaign={campaign}
            rail={campaignRail(data.products, campaign.slug)}
            categories={data.categories}
            onAll={() => shop({ campaign: campaign.slug })}
          />
        )}
        {data && (
          <ProductRail
            title="خصومات"
            rail={offersRail(data.products)}
            categories={data.categories}
            onAll={() => shop({ offers: '1', sort: 'sale' })}
          />
        )}
        {data && (
          <ProductRail title="وصل حديثاً" rail={newRail(data.products)} categories={data.categories} onAll={() => shop({ sort: 'new' })} />
        )}

        {galleryItems && (
          <View
            onLayout={(e) => {
              galleryTop.value = e.nativeEvent.layout.y;
              galleryHeight.value = e.nativeEvent.layout.height;
            }}
          >
            <ChairGallery items={galleryItems} inView={focused && galleryInView} />
          </View>
        )}

        <SalonSection />
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.background },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[2] },
  content: { gap: layout.sectionGap, paddingBottom: layout.sectionGap + space[4] },
  stack: { gap: layout.cardGap, marginTop: -space[2] },
  pillSpace: { height: layout.compact },
  failed: { alignItems: 'center', gap: space[2], paddingVertical: space[2] },
});
