import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import type { ReactElement, ReactNode } from 'react';
import { StyleSheet, View, type RefreshControlProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, hairline, layout, space, text, TOUCH, ui } from '../../lib/theme';
import { PressableScale } from './PressableScale';
import { useScreenMargin } from './Screen';
import { Text } from './Text';

/*
  iOS's large title: the screen's title in large type at the top of the scroll; as it scrolls away a small centred
  title fades into the navigation bar and a hairline appears under the bar. Pulled down, the large title grows a
  little. Pushed screens get a back chevron at the start (pointing right, the way back in Arabic); actions (the cart)
  sit at the end. The bar is part of the layout, not over the content, so pull-to-refresh works everywhere.

  Most screens use LargeHeaderScrollView. A list (FlatList) uses the parts: useCollapsingHeader() for the scroll
  handler, NavBar above the list and LargeTitle as its header.
*/

/** How far the large title scrolls before the small one shows. */
const COLLAPSE = text.largeTitle.lineHeight + space[2];
/** The small title and the bar's hairline fade in over the last stretch; the large title is gone before they start. */
const HANDOFF = COLLAPSE - space[4];

export function useCollapsingHeader() {
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.value = e.contentOffset.y;
  });
  return { scrollY, onScroll };
}

export function BackButton({ onPress }: { onPress?: () => void }) {
  return (
    <PressableScale
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))}
      haptic="light"
      accessibilityRole="button"
      accessibilityLabel="رجوع"
      style={styles.icon}
    >
      <ChevronRight size={28} color={colors.accentInk} strokeWidth={2.25} />
    </PressableScale>
  );
}

/**
 * The navigation bar: safe area on top, 44pt, the small title in the middle. With `scrollY` the title and the
 * hairline show only once the large title has scrolled away; without it they always show (a screen without a
 * large title).
 */
export function NavBar({
  title,
  scrollY,
  back,
  leading,
  trailing,
}: {
  title?: string;
  scrollY?: SharedValue<number>;
  /** A back chevron at the start (`true`: router.back()). */
  back?: boolean | (() => void);
  /** Instead of the back chevron (the home screen's seal). */
  leading?: ReactNode;
  trailing?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const margin = useScreenMargin();
  const collapsed = useAnimatedStyle(() => ({
    opacity: scrollY ? interpolate(scrollY.value, [HANDOFF, COLLAPSE], [0, 1], Extrapolation.CLAMP) : 1,
  }));
  return (
    <View style={[styles.bar, { paddingTop: insets.top, paddingHorizontal: margin - space[3] }]}>
      <View style={styles.row}>
        <View style={styles.side}>{back ? <BackButton onPress={typeof back === 'function' ? back : undefined} /> : leading}</View>
        {title ? (
          <Animated.View style={[styles.center, collapsed]} pointerEvents="none">
            <Text variant="headline" align="center" numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
          </Animated.View>
        ) : null}
        <View style={[styles.side, styles.end]}>{trailing}</View>
      </View>
      <Animated.View style={[styles.hairline, collapsed]} />
    </View>
  );
}

/** The large title, at the top of the scroll; it grows a little when pulled down (not with Reduce Motion). */
export function LargeTitle({ title, scrollY, subtitle }: { title: string; scrollY?: SharedValue<number>; subtitle?: ReactNode }) {
  const margin = useScreenMargin();
  const reduce = useReducedMotion();
  const stretch = useAnimatedStyle(() => {
    const y = scrollY?.value ?? 0;
    return {
      // Fully gone (0) by the time the compact header starts to show, never both at once.
      opacity: interpolate(y, [0, HANDOFF], [1, 0], Extrapolation.CLAMP),
      transform: [{ scale: reduce ? 1 : interpolate(y, [-120, 0], [1.08, 1], Extrapolation.CLAMP) }],
    };
  });
  return (
    <View style={[styles.large, { paddingHorizontal: margin }]}>
      <Animated.View style={[styles.origin, stretch]}>
        <Text variant="largeTitle" numberOfLines={2} accessibilityRole="header">
          {title}
        </Text>
      </Animated.View>
      {subtitle}
    </View>
  );
}

/** A screen with a collapsing large title: the bar, then everything in one scroll. */
export function LargeHeaderScrollView({
  title,
  subtitle,
  back,
  leading,
  trailing,
  children,
  refreshControl,
  contentContainerStyle,
  bottomInset = 0,
}: {
  title: string;
  /** Under the large title (the open-now pill on الرئيسية). */
  subtitle?: ReactNode;
  back?: boolean | (() => void);
  leading?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  /** Room for a BottomBar over the end of the scroll. */
  bottomInset?: number;
}) {
  const { scrollY, onScroll } = useCollapsingHeader();
  const margin = useScreenMargin();
  return (
    <View style={styles.root}>
      <NavBar title={title} scrollY={scrollY} back={back} leading={leading} trailing={trailing} />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={[{ paddingBottom: bottomInset + layout.sectionGap }, contentContainerStyle]}
      >
        <LargeTitle title={title} scrollY={scrollY} subtitle={subtitle} />
        <View style={{ paddingHorizontal: margin, gap: layout.sectionGap }}>{children}</View>
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.background },
  bar: { backgroundColor: ui.background, zIndex: 1 },
  row: { height: layout.navBar, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  side: { minWidth: TOUCH, flexDirection: 'row', alignItems: 'center' },
  end: { justifyContent: 'flex-end' },
  center: { position: 'absolute', left: TOUCH + space[4], right: TOUCH + space[4], alignItems: 'center' },
  icon: { width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  hairline: { height: hairline, backgroundColor: ui.separator },
  // Clipped to its own box: no glyph of the large title ever paints outside it (under the bar).
  large: { gap: space[2], paddingTop: space[1], paddingBottom: space[4], overflow: 'hidden' },
  origin: { transformOrigin: 'right center' },
});
