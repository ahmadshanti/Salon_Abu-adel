import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { openStatus, type Week } from '../lib/salon';
import { colors, radius, space } from '../lib/theme';
import { AppText } from './AppText';

/** «مفتوح الآن، يغلق 10 مساءً» with a dot (green when open), refreshed every 30 seconds. `onBand`: on the green band. */
export function OpenNow({ week, onBand }: { week: Week; onBand?: { ink: string; inkMuted: string; accent: string } }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const status = openStatus(now, week);
  const ink = onBand?.ink ?? colors.ink;
  const muted = onBand?.inkMuted ?? colors.inkMuted;
  const accent = onBand?.accent ?? colors.accent;
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <View style={[styles.dot, { borderColor: status.open ? accent : muted }, status.open && { backgroundColor: accent }]} />
      <AppText style={[styles.text, { color: status.open ? ink : muted }]}>{status.label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  dot: { width: space[2], height: space[2], borderRadius: radius.pill, borderWidth: 1 },
  text: { fontSize: 15 },
});
