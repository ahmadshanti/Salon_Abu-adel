import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { layout, ui } from '../../lib/theme';

/** The screen's side margin: 16, or 20 on the largest phones. */
export function useScreenMargin() {
  const { width } = useWindowDimensions();
  return width >= layout.largePhone ? layout.marginLarge : layout.margin;
}

/**
 * Every screen's root: the off-white ground, full height. `top`: keep clear of the status bar (a screen without a
 * LargeHeader, which handles it itself).
 */
export function Screen({ children, top, style }: { children: ReactNode; top?: boolean; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.root, top && { paddingTop: insets.top }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ui.background },
});
