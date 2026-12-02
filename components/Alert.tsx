import type { ReactNode } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { colors, font, radius, space } from '../lib/theme';
import { whatsappChatUrl } from '../lib/whatsapp';
import { AppText } from './AppText';

/**
 * The website's error box (.error in auth and booking, .ad-sheet__error): an oud edge on the sunk ground, the text in
 * ink. `contact`: the sentence ends with a WhatsApp link to the salon («تواصل مع الصالون», or the auth pages' «تواصل
 * معنا على واتساب»). `action`: an inline link of the box's own (e.g. «سجّل الدخول»).
 */
export function Alert({
  children,
  contact,
  action,
}: {
  children: ReactNode;
  contact?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <AppText style={styles.box} accessibilityRole="alert">
      {children}
      {action && (
        <>
          {' '}
          <AppText style={styles.link} onPress={action.onPress} accessibilityRole="link">
            {action.label}
          </AppText>
        </>
      )}
      {contact && (
        <>
          {' '}
          <AppText style={styles.link} onPress={() => Linking.openURL(whatsappChatUrl()).catch(() => {})} accessibilityRole="link">
            {contact}
          </AppText>
        </>
      )}
    </AppText>
  );
}

const styles = StyleSheet.create({
  box: {
    marginBottom: space[3],
    padding: space[3],
    borderWidth: 1,
    borderColor: colors.oud,
    borderRadius: radius.hair,
    backgroundColor: colors.surfaceSunk,
    fontSize: 14,
    lineHeight: 14 * 1.6,
  },
  link: { ...font(500), fontSize: 14, color: colors.accentInk, textDecorationLine: 'underline' },
});
