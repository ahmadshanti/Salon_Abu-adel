import { StyleSheet, View } from 'react-native';
import { colors, layout, space } from '../../lib/theme';
import { BrandMark } from '../brand/BrandMark';
import { Button, type ButtonVariant } from './Button';
import { Text } from './Text';

/**
 * An empty list, or a load that failed: the seal in quiet green, a title, a line, and one action («احجز موعد»,
 * «أعد المحاولة»). The same shape for both, so a screen never shows a blank space.
 */
export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: { title: string; onPress: () => void; variant?: ButtonVariant };
}) {
  return (
    <View style={styles.box}>
      <View style={styles.seal}>
        <BrandMark kind="seal" tone="mono" color={colors.lineStrong} width={56} />
      </View>
      <Text variant="headline" align="center">
        {title}
      </Text>
      {message && (
        <Text variant="callout" tone="muted" align="center">
          {message}
        </Text>
      )}
      {action && (
        <View style={styles.action}>
          <Button title={action.title} onPress={action.onPress} variant={action.variant ?? 'secondary'} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: space[2], paddingVertical: layout.sectionGap, paddingHorizontal: space[6] },
  seal: { marginBottom: space[2] },
  action: { marginTop: space[3] },
});
