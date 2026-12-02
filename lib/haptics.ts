import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/*
  The app's haptics, one name per meaning (design pass D1):
    selection  a choice in a list, a chip, a segment, a tab
    light      a press that opens or adds something
    success    a booking or an order is done
    warning    an error the customer can fix
  Silent on the web; a phone without a haptic engine ignores them.
*/

const on = Platform.OS === 'ios' || Platform.OS === 'android';
const quiet = () => undefined;

export const haptics = {
  selection: () => {
    if (on) Haptics.selectionAsync().catch(quiet);
  },
  light: () => {
    if (on) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(quiet);
  },
  success: () => {
    if (on) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(quiet);
  },
  warning: () => {
    if (on) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(quiet);
  },
};

export type HapticKind = keyof typeof haptics;
