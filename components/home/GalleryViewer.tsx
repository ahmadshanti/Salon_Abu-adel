import { Image } from 'expo-image';
import { X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { FlatList, Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { haptics } from '../../lib/haptics';
import type { GalleryItem } from '../../lib/queries';
import { colors, motion, radius, space, TOUCH, ui } from '../../lib/theme';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { GalleryVideo } from './GalleryVideo';

/*
  «زباينا المرتّبين» full screen (the website's ReelViewer, for a phone): one item per screen on the dark media ground,
  a swipe goes to the next or the one before (paging, right to left), the current video plays on a loop (silent).
  «3 / 5» at the top, western digits like the prices; × closes, and so does a pull down: past a quarter of the screen
  it closes, on the way the item follows the finger and shrinks; let go before that and it springs back. A selection
  haptic on each new item.
*/

const CLOSE_SHARE = 0.25;
const CLOSE_SPEED = 1000;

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
  const list = useRef<FlatList<GalleryItem>>(null);
  const drag = useSharedValue(0);

  const close = () => onClose(at);

  const pull = usePanGesture({
    activeOffsetY: space[4],
    failOffsetX: [-space[4], space[4]],
    onUpdate: (e) => {
      'worklet';
      drag.value = Math.max(0, e.translationY);
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.translationY > height * CLOSE_SHARE || e.velocityY > CLOSE_SPEED) scheduleOnRN(close);
      else drag.value = withSpring(0, motion.spring);
    },
  });

  const frame = useAnimatedStyle(() => {
    const scale = reduce ? 1 : interpolate(drag.value, [0, height], [1, 0.85], Extrapolation.CLAMP);
    return {
      transform: [{ translateY: reduce ? 0 : drag.value }, { scale }],
      borderRadius: interpolate(drag.value, [0, height * CLOSE_SHARE], [0, radius.lg + space[2]], Extrapolation.CLAMP),
    };
  });
  const ground = useAnimatedStyle(() => ({
    opacity: interpolate(drag.value, [0, height * CLOSE_SHARE * 1.5], [1, 0.3], Extrapolation.CLAMP),
  }));

  if (start === null) return null;
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.ground, ground]} />
        <GestureDetector gesture={pull}>
          <Animated.View style={[styles.frame, frame]}>
            <FlatList
              ref={list}
              data={items}
              keyExtractor={(i) => i.id}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={start}
              getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
              onMomentumScrollEnd={(e) => {
                const next = Math.round(Math.abs(e.nativeEvent.contentOffset.x) / width);
                if (next !== at) {
                  haptics.selection();
                  setAt(next);
                }
              }}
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
        </GestureDetector>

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
      </GestureHandlerRootView>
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
