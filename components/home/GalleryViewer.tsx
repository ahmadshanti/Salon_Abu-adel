import { Image } from 'expo-image';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { haptics } from '../../lib/haptics';
import type { GalleryItem } from '../../lib/queries';
import { colors, radius, space, TOUCH, ui } from '../../lib/theme';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { GalleryVideo } from './GalleryVideo';

/*
  «زباينا المرتّبين» full screen, the website's ReelViewer for a phone: one item per screen on the dark media ground,
  moving up and down like reels: a swipe up is the next item, down the one before, the finger followed one to one with
  the system's paging (past the last item the list gives and springs back). The current video plays on a loop
  (silent). «3 / 5» at the top, western digits like the prices; × closes, and on the first item so does a pull down:
  the item shrinks a little and the ground fades as it comes; past CLOSE_PULL it closes when let go, before that it
  springs back (the list's own bounce). A selection haptic on each new item.
*/

const CLOSE_PULL = 110;

export function GalleryViewer({
  items,
  start,
  onClose,
}: {
  items: GalleryItem[];
  /** The item to open on; null: closed. The caller keys the viewer by it, so each opening starts fresh. */
  start: number | null;
  onClose: (at: number) => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [at, setAt] = useState(start ?? 0);
  const pull = useSharedValue(0);

  const close = () => onClose(at);
  const closeFirst = () => onClose(0);
  const settle = (next: number) => {
    if (next === at || next < 0 || next >= items.length) return;
    haptics.selection();
    setAt(next);
  };

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      // Above the first item (iOS's bounce): how far it is pulled down.
      pull.value = Math.max(0, -e.contentOffset.y);
    },
    onEndDrag: (e) => {
      if (-e.contentOffset.y > CLOSE_PULL) scheduleOnRN(closeFirst);
    },
    onMomentumEnd: (e) => {
      scheduleOnRN(settle, Math.round(e.contentOffset.y / height));
    },
  });

  const frame = useAnimatedStyle(() => ({
    transform: [{ scale: reduce ? 1 : interpolate(pull.value, [0, height], [1, 0.85], Extrapolation.CLAMP) }],
    borderRadius: interpolate(pull.value, [0, CLOSE_PULL], [0, radius.lg + space[2]], Extrapolation.CLAMP),
  }));
  const ground = useAnimatedStyle(() => ({
    opacity: interpolate(pull.value, [0, CLOSE_PULL * 2], [1, 0.3], Extrapolation.CLAMP),
  }));

  if (start === null) return null;
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <View style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.ground, ground]} />
        <Animated.View style={[styles.frame, frame]}>
          <Animated.FlatList
            data={items}
            keyExtractor={(i) => i.id}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            initialScrollIndex={start}
            getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
            onScroll={onScroll}
            scrollEventThrottle={16}
            windowSize={3}
            renderItem={({ item, index }) => (
              <View style={{ width, height }}>
                <Image
                  source={item.kind === 'video' ? (item.poster ?? item.sm) : item.src}
                  placeholder={item.sm}
                  style={StyleSheet.absoluteFill}
                  contentFit="contain"
                  transition={150}
                  cachePolicy="memory-disk"
                  accessible
                  accessibilityLabel={`${item.kind === 'video' ? 'فيديو' : 'صورة'} ${index + 1} من ${items.length}`}
                />
                {item.kind === 'video' && index === at && <GalleryVideo src={item.src} playing fit="contain" />}
              </View>
            )}
          />
        </Animated.View>

        <View style={[styles.top, { paddingTop: insets.top + space[2] }]} pointerEvents="box-none">
          <View style={styles.counter}>
            <Text variant="footnote" weight={600} tone="onAccent" tabular ltr>
              {`${at + 1} / ${items.length}`}
            </Text>
          </View>
          <PressableScale onPress={close} haptic="light" accessibilityRole="button" accessibilityLabel="إغلاق" style={styles.close}>
            <View style={styles.closeDisc}>
              <X size={18} color={colors.onAccent} strokeWidth={2.5} />
            </View>
          </PressableScale>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, direction: 'rtl' },
  ground: { backgroundColor: colors.media },
  frame: { flex: 1, overflow: 'hidden' },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[4],
  },
  counter: { paddingHorizontal: space[3], paddingVertical: space[1], borderRadius: radius.pill, backgroundColor: ui.veil },
  close: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  closeDisc: {
    width: space[8],
    height: space[8],
    borderRadius: radius.pill,
    backgroundColor: ui.veil,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
