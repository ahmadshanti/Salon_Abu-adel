import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radius, shadowPanel } from '../lib/theme';

/**
 * A section layer, as the website stacks them after the opening (page.module.css `.curtain`): opaque, a hairline
 * top edge, rounded top corners, the panel shadow. `sunk`: on `surfaceSunk` (the website's «الصالون»).
 */
export function Curtain({ children, sunk }: { children: ReactNode; sunk?: boolean }) {
  return <View style={[styles.curtain, sunk && styles.sunk]}>{children}</View>;
}

const styles = StyleSheet.create({
  curtain: {
    backgroundColor: colors.ground,
    borderTopWidth: 1,
    borderColor: colors.line,
    borderTopLeftRadius: radius.md * 2,
    borderTopRightRadius: radius.md * 2,
    ...shadowPanel,
  },
  sunk: { backgroundColor: colors.surfaceSunk },
});
