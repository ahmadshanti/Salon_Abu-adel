import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { band, hairline, space, text } from '../../lib/theme';
import { BrandMark } from '../brand/BrandMark';
import { Text } from '../ui/Text';

/*
  The services sliding by without end on a thin green band (the website's ServicesMarquee): the names in white, the
  seal (mono, from the brand file) between them. The run is written twice so the loop has no seam, and it moves toward
  the reading direction's end at an even pace, on the UI thread. With Reduce Motion it stands still: one line, the
  band as thin as ever. Hidden from screen readers: the price list says the same.
*/

/** The website's 40 s for a run, at its larger type; a phone's run is shorter, so the speed is kept per point. */
const POINTS_PER_SECOND = 32;

export function ServicesMarquee({ names }: { names: string[] }) {
  const reduce = useReducedMotion();
  const [runWidth, setRunWidth] = useState(0);
  const x = useSharedValue(0);

  useEffect(() => {
    if (reduce || runWidth === 0) return;
    x.value = 0;
    x.value = withRepeat(withTiming(runWidth, { duration: (runWidth / POINTS_PER_SECOND) * 1000, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(x);
  }, [reduce, runWidth, x]);

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  if (names.length === 0) return null;

  const run = (copy: boolean) => (
    <View
      style={styles.run}
      onLayout={copy ? undefined : (e) => setRunWidth(Math.round(e.nativeEvent.layout.width))}
      importantForAccessibility="no-hide-descendants"
    >
      {names.map((n, i) => (
        <View key={`${n}-${i}`} style={styles.item}>
          <Text variant="headline" weight={700} tone="onAccent" numberOfLines={1} style={styles.name}>
            {n}
          </Text>
          <BrandMark kind="seal" tone="mono" color={band.lineStrong} width={18} />
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.band} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.track, slide]}>
        {run(false)}
        {!reduce && run(true)}
      </Animated.View>
    </View>
  );
}

/** Before the services are in: the same band, quiet, the same height. */
export function ServicesMarqueeSkeleton() {
  return (
    <View style={styles.band}>
      <View style={styles.empty} />
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    overflow: 'hidden',
    backgroundColor: band.ground,
    borderTopWidth: hairline,
    borderBottomWidth: hairline,
    borderColor: band.line,
  },
  track: { flexDirection: 'row', alignSelf: 'flex-start' },
  run: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: space[5], paddingEnd: space[5], paddingVertical: space[3] },
  name: { lineHeight: text.headline.lineHeight, flexShrink: 0 },
  empty: { height: space[3] * 2 + text.headline.lineHeight },
});
