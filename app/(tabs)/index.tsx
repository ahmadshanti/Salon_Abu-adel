import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedReaction, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { BrandMark } from '../../components/brand/BrandMark';
import { BookingHero } from '../../components/home/BookingHero';
import { CategoryTiles, CategoryTilesSkeleton } from '../../components/home/CategoryTiles';
import { ChairGallery, ChairGallerySkeleton } from '../../components/home/ChairGallery';
import { OpenNowPill } from '../../components/home/OpenNowPill';
import { CampaignRail, ProductRail, ProductRailSkeleton } from '../../components/home/ProductRail';
import { SalonSection } from '../../components/home/SalonSection';
import { ServicesMarquee, ServicesMarqueeSkeleton } from '../../components/home/ServicesMarquee';
import { ServicesRow, ServicesRowSkeleton } from '../../components/home/ServicesRow';
import { Button } from '../../components/ui/Button';
import { CartButton } from '../../components/ui/CartButton';
import { LargeTitle, NavBar, useCollapsingHeader } from '../../components/ui/LargeHeader';
import { Reveal } from '../../components/ui/Reveal';
import { Skeleton } from '../../components/ui/Skeleton';
import { useScreenMargin } from '../../components/ui/Screen';
import { Text } from '../../components/ui/Text';
import { campaignRail, newRail, offersRail } from '../../lib/home-rails';
import { refreshHome, refreshPersonal, useHome } from '../../lib/home-store';
import { categoryTiles, GALLERY_MIN, rowItems } from '../../lib/queries';
import { colors, layout, space, ui } from '../../lib/theme';

/*
  الرئيسية (design pass D3). A compact bar (the seal, «عدلي», the cart), the greeting as the large title with the
  open-now pill under it, then in this order: the booking card (the coming booking, or the next free time), the
  services, the services band, the categories, the campaign's row when one runs, «خصومات», «وصل حديثاً», «زباينا
  المرتّبين» (the most room), «الصالون» with the map and the ways to reach it. No footer: the credit is in حسابي.

  Instant on open: the data is fetched at launch while the logo draws, and the last copy is saved on the phone
  (lib/home-store.ts), so the screen usually has everything at its first frame. What isn't there yet shows as a
  skeleton of the same size and fades in when it lands, the sections one after the other (Reveal). The heavy parts,
  the gallery's videos and the map, are mounted only as they come near the screen.
*/

/** Where a part of the scroll is: `near` once it is within two screens (and stays so), `seen` while on screen. */
function usePlace(scrollY: SharedValue<number>, screenH: number) {
  const top = useSharedValue(-1);
  const height = useSharedValue(0);
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const update = useCallback((v: number) => {
    if (v >= 1) setNear(true);
    setSeen(v === 2);
  }, []);
  useAnimatedReaction(
    () => {
      if (top.value < 0) return 0;
      const t = top.value - scrollY.value;
      if (t < screenH * 0.7 && t + height.value > screenH * 0.3) return 2;
      return t < screenH * 2 ? 1 : 0;
    },
    (v, was) => {
      if (v !== was) scheduleOnRN(update, v);
    },
    [screenH],
  );
  const onLayout = (e: LayoutChangeEvent) => {
    top.value = e.nativeEvent.layout.y;
    height.value = e.nativeEvent.layout.height;
  };
  return { near, seen, onLayout };
}

/**
 * The screen's first frame holds only what fits on it (down to the categories); the rows below come one frame later,
 * the gallery and «الصالون» the frame after: the first frame is quick, and nothing on screen moves (the rest is under it).
 */
function useStagedMount() {
  const [stage, setStage] = useState(0);
  useEffect(() => {
    let id = requestAnimationFrame(() => {
      setStage(1);
      id = requestAnimationFrame(() => setStage(2));
    });
    return () => cancelAnimationFrame(id);
  }, []);
  return stage;
}

export default function HomeScreen() {
  const home = useHome();
  const margin = useScreenMargin();
  const { height: screenH } = useWindowDimensions();
  const { scrollY, onScroll } = useCollapsingHeader();
  const [refreshing, setRefreshing] = useState(false);
  const [focused, setFocused] = useState(true);
  const gallery = usePlace(scrollY, screenH);
  const salon = usePlace(scrollY, screenH);
  const stage = useStagedMount();

  // The booking card again each time the tab shows (a booking made or cancelled since), quietly.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      refreshPersonal();
      return () => setFocused(false);
    }, []),
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await refreshHome();
    setRefreshing(false);
  }, []);

  const { week, extensions, services, catalog, gallery: galleryItems, name, hero } = home;
  const tiles = useMemo(() => (catalog ? categoryTiles(catalog) : []), [catalog]);
  const campaign = catalog?.campaigns[0] ?? null;
  const showGallery = galleryItems === undefined || (galleryItems !== null && rowItems(galleryItems).length >= GALLERY_MIN);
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
          subtitle={week ? <OpenNowPill week={week} extensions={extensions} /> : week === undefined ? <Skeleton width={220} height={layout.compact} round style={styles.pillSkeleton} /> : <View style={styles.pillSpace} />}
        />

        <View style={[styles.stack, { paddingHorizontal: margin }]}>
          <BookingHero state={hero ?? { kind: 'loading' }} />
          {failed && (
            <View style={styles.failed}>
              <Text variant="callout" tone="muted" align="center">
                تعذّر تحميل بعض الأقسام الآن.
              </Text>
              <Button title="أعد المحاولة" variant="secondary" size="small" onPress={refresh} />
            </View>
          )}
        </View>

        {services !== null && (
          <Reveal ready={!!services} order={0} skeleton={<ServicesRowSkeleton />}>
            {services && <ServicesRow services={services} />}
          </Reveal>
        )}

        {services !== null && (
          <Reveal ready={!!services} order={1} skeleton={<ServicesMarqueeSkeleton />}>
            {services && <ServicesMarquee names={services.map((s) => s.name_ar)} />}
          </Reveal>
        )}

        {catalog !== null && (
          <Reveal ready={!!catalog} order={2} skeleton={<CategoryTilesSkeleton />}>
            {tiles.length > 0 && <CategoryTiles categories={tiles} />}
          </Reveal>
        )}

        {stage >= 1 && catalog && campaign && (
          <CampaignRail
            campaign={campaign}
            rail={campaignRail(catalog.products, campaign.slug)}
            categories={catalog.categories}
            onAll={() => shop({ campaign: campaign.slug })}
          />
        )}
        {stage >= 1 && catalog !== null && (
          <Reveal ready={!!catalog} order={3} skeleton={<ProductRailSkeleton title="خصومات" />}>
            {catalog && (
              <ProductRail
                title="خصومات"
                rail={offersRail(catalog.products)}
                categories={catalog.categories}
                onAll={() => shop({ offers: '1' })}
              />
            )}
          </Reveal>
        )}
        {stage >= 1 && catalog !== null && (
          <Reveal ready={!!catalog} order={4} skeleton={<ProductRailSkeleton title="وصل حديثاً" />}>
            {catalog && (
              <ProductRail title="وصل حديثاً" rail={newRail(catalog.products)} categories={catalog.categories} onAll={() => shop({ new: '1' })} />
            )}
          </Reveal>
        )}

        {stage >= 2 && showGallery && (
          <View onLayout={gallery.onLayout}>
            <Reveal ready={!!galleryItems} order={5} skeleton={<ChairGallerySkeleton />}>
              {galleryItems && <ChairGallery items={galleryItems} near={gallery.near} inView={focused && gallery.seen} />}
            </Reveal>
          </View>
        )}

        {stage >= 2 && (
          <View onLayout={salon.onLayout}>
            <SalonSection near={salon.near} />
          </View>
        )}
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
  pillSkeleton: { marginVertical: 0 },
  failed: { alignItems: 'center', gap: space[2], paddingVertical: space[2] },
});
