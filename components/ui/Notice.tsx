import type { ReactNode } from 'react';
import { Linking, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, hairline, layout, radius, space, ui } from '../../lib/theme';
import { whatsappChatUrl } from '../../lib/whatsapp';
import { Button } from './Button';
import { Text } from './Text';

/**
 * A note to read before going on (an error, a price that changed): a white card with an oud edge at its start, the
 * words in ink, and its actions as plain buttons under them (never underlined links). `contact`: a button that opens
 * the salon's WhatsApp («تواصل مع الصالون»).
 */
export function Notice({
  children,
  action,
  contact,
  style,
}: {
  children: ReactNode;
  action?: { label: string; onPress: () => void };
  contact?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.box, style]} accessibilityRole="alert">
      <Text variant="callout">{children}</Text>
      {(action || contact) && (
        <View style={styles.actions}>
          {action && <Button title={action.label} variant="plain" size="small" onPress={action.onPress} style={styles.button} />}
          {contact && (
            <Button
              title={contact}
              variant="plain"
              size="small"
              onPress={() => Linking.openURL(whatsappChatUrl()).catch(() => {})}
              style={styles.button}
            />
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space[1],
    padding: layout.cardPadding,
    borderRadius: radius.md,
    borderWidth: hairline,
    borderColor: colors.oud,
    borderStartWidth: space[1],
    backgroundColor: ui.card,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginStart: -space[2] },
  button: { alignSelf: 'flex-start' },
});
