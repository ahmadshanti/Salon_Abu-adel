import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { backdropPhotos, rowItems, type GalleryItem } from '../../lib/queries';
import { band, layout, radius, space } from '../../lib/theme';
import { PressableScale } from '../ui/PressableScale';
import { useScreenMargin } from '../ui/Screen';
import { Text } from '../ui/Text';
import { GalleryVideo } from './GalleryVideo';
import { GalleryViewer } from './GalleryViewer';

/*
  «زباينا المرتّبين», the website's ChairGallery for a phone, and the room on الرئيسية it deserves: the green band, the
  title, then the salon's photos and silent videos as tall rounded cards across the whole width, one in the middle at
  a time (snapping), its neighbours' edges showing and a little smaller. The middle one plays while the section is on
  screen (never with Reduce Motion: posters only); a tap opens it full screen, where a swipe goes from one to the next
  (GalleryViewer). The «خلفية» photos change slowly behind the title, under the band's green. No caption, no name.
*/

const RATIO: Record<GalleryItem['aspect'], number> = { '9:16': 9 / 16, '4:5': 4 / 5, '1:1': 1 };
/** The middle card's share of the screen's width (a 9:16 card); photos keep their shape at the same height. */
const CARD_SHARE = 0.7;
const NEIGHBOUR_SCALE = 0.92;
const BACKDROP_EVERY = 7000;

export function ChairGallery({ items: all, near, inView }: { items: GalleryItem[]; near: boolean; inView: boolean }) {
  const { width: screenW } = useWindowDimensions();
  const reduce = useReducedMotion();
  const items = useMemo(() => rowItems(all), [all]);
  const photos = useMemo(() => backdropPhotos(all), [all]);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const margin = useScreenMargin();
  const row = useRef<Animated.ScrollView>(null);

  const height = cardHeight(screenW);
  const widths = items.map((i) => Math.round(height * RATIO[i.aspect]));
  const gap = layout.cardGap;
  // Each card's centre along the row, and the offsets that bring each to the middle of the screen.
  const padStart = (screenW - widths[0]) / 2;
  const padEnd = (screenW - widths[widths.length - 1]) / 2;
  const centres: number[] = [];
  widths.reduce((x, w) => {
    centres.push(x + w / 2);
    return x + w + gap;
  }, padStart);
  const offsets = centres.map((c) => c - screenW / 2);

  const scrollX = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    // The web reports a right-to-left scroll as negative.
    scrollX.value = Math.abs(e.contentOffset.x);
  });
  useAnimatedReaction(
    () => {
      let best = 0;
      for (let i = 1; i < offsets.length; i++) {
        if (Math.abs(offsets[i] - scrollX.value) < Math.abs(offsets[best] - scrollX.value)) best = i;
      }
      return best;
    },
    (now, was) => {
      if (now !== was) scheduleOnRN(setActive, now);
    },
    [offsets],
  );

  return (
    <View style={styles.section}>
      {photos.length > 0 && <Backdrop photos={photos} paused={reduce || open !== null} />}
      <View style={{ paddingHorizontal: margin }}>
        <Text variant="largeTitle" tone="onAccent" accessibilityRole="header">
          زباينا المرتّبين
        </Text>
      </View>

      <Animated.ScrollView
        ref={row}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToOffsets={offsets}
        decelerationRate="fast"
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingStart: padStart, paddingEnd: padEnd, gap }}
        accessibilityLabel="صور وفيديوهات زباينا المرتّبين"
      >
        {items.map((item, i) => (
          <Card
            key={item.id}
            item={item}
            index={i}
            count={items.length}
            width={widths[i]}
            height={height}
            offset={offsets[i]}
            scrollX={scrollX}
            video={reduce || !near || open !== null || active !== i ? 'off' : inView ? 'play' : 'still'}
            onOpen={() => setOpen(i)}
          />
        ))}
      </Animated.ScrollView>

      {items.length > 1 && <Dots count={items.length} active={active} />}

      <GalleryViewer
        key={open ?? 'closed'}
        items={items}
        start={open}
        onClose={(at) => {
          // Back on the row at the item that was open, so the row and the viewer agree.
          setOpen(null);
          setActive(at);
          row.current?.scrollTo({ x: offsets[at], animated: false });
        }}
      />
    </View>
  );
}

function Card({
  item,
  index,
  count,
  width,
  height,
  offset,
  scrollX,
  video,
  onOpen,
}: {
  item: GalleryItem;
  index: number;
  count: number;
  width: number;
  height: number;
  offset: number;
  scrollX: SharedValue<number>;
  /** The middle card's video: not mounted, mounted and still on its first frame (near), or playing (on screen). */
  video: 'off' | 'still' | 'play';
  onOpen: () => void;
}) {
  const reduce = useReducedMotion();
  const near = useAnimatedStyle(() => {
    const away = Math.abs(scrollX.value - offset);
    return { transform: [{ scale: reduce ? 1 : interpolate(away, [0, width], [1, NEIGHBOUR_SCALE], Extrapolation.CLAMP) }] };
  });
  const isVideo = item.kind === 'video';
  const poster = isVideo ? (item.poster ?? item.sm) : item.sm;
  return (
    <Animated.View style={near}>
      <PressableScale
        onPress={onOpen}
        haptic="light"
        scaleTo={0.98}
        accessibilityRole="imagebutton"
        accessibilityLabel={`${isVideo ? 'فيديو' : 'صورة'} ${index + 1} من ${count}، افتحه`}
        style={[styles.card, { width, height }]}
      >
        <Image source={poster} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} cachePolicy="memory-disk" />
        {isVideo && video !== 'off' && <GalleryVideo src={item.src} playing={video === 'play'} />}
      </PressableScale>
    </Animated.View>
  );
}

/** The middle card's height: a 9:16 card CARD_SHARE of the screen wide. */
const cardHeight = (screenW: number) => Math.round((screenW * CARD_SHARE) / RATIO['9:16']);

/** Before the gallery is in: the same band, title and size, a card in the middle and its neighbours' edges. */
export function ChairGallerySkeleton() {
  const { width: screenW } = useWindowDimensions();
  const margin = useScreenMargin();
  const height = cardHeight(screenW);
  const width = Math.round(height * RATIO['9:16']);
  const side = (screenW - width) / 2 - layout.cardGap;
  return (
    <View style={styles.section}>
      <View style={{ paddingHorizontal: margin }}>
        <Text variant="largeTitle" tone="onAccent" accessibilityRole="header">
          زباينا المرتّبين
        </Text>
      </View>
      <View style={styles.skeletonRow}>
        <View style={[styles.skeletonCard, { width: side, height: height * NEIGHBOUR_SCALE }]} />
        <View style={[styles.skeletonCard, { width, height }]} />
        <View style={[styles.skeletonCard, { width: side, height: height * NEIGHBOUR_SCALE }]} />
      </View>
      <View style={styles.dots} />
    </View>
  );
}

/** Which card is in the middle: a short line of dots under the row. */
function Dots({ count, active }: { count: number; active: number }) {
  return (
    <View style={styles.dots} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.dot, i === active && styles.dotOn]} />
      ))}
    </View>
  );
}

/** The «خلفية» photos, one after another, cross-fading every few seconds behind a deep green wash. */
function Backdrop({ photos, paused }: { photos: GalleryItem[]; paused: boolean }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (paused || photos.length < 2) return;
    const id = setInterval(() => setAt((n) => (n + 1) % photos.length), BACKDROP_EVERY);
    return () => clearInterval(id);
  }, [paused, photos.length]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Image
        source={photos[at % photos.length].src}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={{ duration: 1200, effect: 'cross-dissolve' }}
        cachePolicy="memory-disk"
      />
      <View style={[StyleSheet.absoluteFill, styles.wash]} />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { backgroundColor: band.surfaceSunk, paddingVertical: layout.sectionGap + space[4], gap: space[5], overflow: 'hidden' },
  card: { borderRadius: radius.lg + space[2], overflow: 'hidden', backgroundColor: band.surface },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space[2], height: space[2] },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: layout.cardGap },
  skeletonCard: { borderRadius: radius.lg + space[2], backgroundColor: band.surface },
  dot: { width: space[2], height: space[2], borderRadius: radius.pill, backgroundColor: band.line },
  dotOn: { width: space[5], backgroundColor: band.ink },
  wash: { backgroundColor: band.surfaceSunk, opacity: 0.86 },
});
