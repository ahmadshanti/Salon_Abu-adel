import { Image } from 'expo-image';
import { X } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Modal, ScrollView, StyleSheet, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../../lib/haptics';
import { colors, radius, space, stageMultiply, TOUCH, ui } from '../../lib/theme';
import { BrandMark } from '../brand/BrandMark';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';

/*
  The product page's photos: 4:5 on the light stage (the product contained and blended into it, as on the cards),
  across the screen's width inside its margins. With more than one photo they page sideways with dots under them; a
  tap opens them full screen on the dark ground, where a pinch zooms (iOS) and × closes. The catalog has one photo a
  product today (products.image_path), so the dots show only once a product has more.
*/

export function ProductGallery({
  photos,
  width,
  label,
  dim,
  corner,
}: {
  /** The large photos (.webp); empty: the seal on the stage. */
  photos: string[];
  /** The stage's width. */
  width: number;
  /** The photos' words for screen readers («عطر X من صالون عدلي»). */
  label: string;
  /** Out of stock: the photo dimmed. */
  dim?: boolean;
  /** On the stage's top corner (the heart). */
  corner?: React.ReactNode;
}) {
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const height = Math.round(width * 1.25);

  const onSettle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(Math.abs(e.nativeEvent.contentOffset.x) / width);
    if (next !== at) {
      haptics.selection();
      setAt(next);
    }
  };

  return (
    <View>
      <View style={[styles.stage, { width, height }]}>
        {photos.length === 0 ? (
          <View style={styles.empty}>
            <BrandMark kind="seal" tone="mono" color={colors.lineStrong} width={96} />
          </View>
        ) : (
          <FlatList
            data={photos}
            keyExtractor={(src) => src}
            horizontal
            pagingEnabled
            scrollEnabled={photos.length > 1}
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onSettle}
            renderItem={({ item, index }) => (
              <PressableScale
                onPress={() => setOpen(true)}
                haptic="light"
                scaleTo={1}
                accessibilityRole="imagebutton"
                accessibilityLabel={photos.length > 1 ? `${label}، صورة ${index + 1} من ${photos.length}` : label}
                accessibilityHint="افتح الصورة بالشاشة كاملة"
                style={{ width, height }}
              >
                <View style={styles.frame}>
                  <Image
                    source={item}
                    style={[StyleSheet.absoluteFill, dim && styles.dim]}
                    contentFit="contain"
                    transition={150}
                    cachePolicy="memory-disk"
                  />
                  <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.multiply]} />
                </View>
              </PressableScale>
            )}
          />
        )}
        {corner ? <View style={styles.corner}>{corner}</View> : null}
      </View>
      {photos.length > 1 && (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {photos.map((src, i) => (
            <View key={src} style={[styles.dot, i === at && styles.dotOn]} />
          ))}
        </View>
      )}
      {open && <PhotoViewer photos={photos} start={at} label={label} onClose={() => setOpen(false)} />}
    </View>
  );
}

/** Full screen, on the dark ground: the photos side by side, a pinch zooms one (iOS), × closes. */
function PhotoViewer({ photos, start, label, onClose }: { photos: string[]; start: number; label: string; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [at, setAt] = useState(start);
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.viewer}>
        <FlatList
          data={photos}
          keyExtractor={(src) => src}
          horizontal
          pagingEnabled
          initialScrollIndex={start}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setAt(Math.round(Math.abs(e.nativeEvent.contentOffset.x) / width))}
          renderItem={({ item, index }) => (
            <ScrollView
              style={{ width, height }}
              contentContainerStyle={{ width, height }}
              maximumZoomScale={3}
              minimumZoomScale={1}
              bouncesZoom
              centerContent
              showsHorizontalScrollIndicator={false}
              showsVerticalScrollIndicator={false}
            >
              <Image
                source={item}
                style={{ width, height }}
                contentFit="contain"
                cachePolicy="memory-disk"
                accessible
                accessibilityLabel={photos.length > 1 ? `${label}، صورة ${index + 1} من ${photos.length}` : label}
              />
            </ScrollView>
          )}
        />
        <View style={[styles.top, { paddingTop: insets.top + space[2] }]} pointerEvents="box-none">
          {photos.length > 1 ? (
            <View style={styles.counter}>
              <Text variant="footnote" weight={600} tone="onAccent" tabular ltr>
                {`${at + 1} / ${photos.length}`}
              </Text>
            </View>
          ) : (
            <View />
          )}
          <PressableScale onPress={onClose} haptic="light" accessibilityRole="button" accessibilityLabel="إغلاق" style={styles.close}>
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
  stage: { backgroundColor: colors.stage, borderRadius: radius.lg, overflow: 'hidden' },
  // The product's own box inside the stage (the cards' frame): 8% from each side, 10% from the top, 6% from the bottom.
  frame: { position: 'absolute', top: '10%', bottom: '6%', start: '8%', end: '8%', backgroundColor: colors.ground },
  multiply: { backgroundColor: stageMultiply.color, opacity: stageMultiply.opacity },
  dim: { opacity: 0.45 },
  empty: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', top: space[1], end: space[1] },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space[2], marginTop: space[3] },
  dot: { width: space[2], height: space[2], borderRadius: radius.pill, backgroundColor: colors.lineStrong },
  dotOn: { width: space[5], backgroundColor: colors.accent },
  viewer: { flex: 1, backgroundColor: colors.media, direction: 'rtl' },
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
  closeDisc: { width: space[8], height: space[8], borderRadius: radius.pill, backgroundColor: ui.veil, alignItems: 'center', justifyContent: 'center' },
});
