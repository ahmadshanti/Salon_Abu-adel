import { Text, type TextProps } from 'react-native';
import { colors, type } from '../lib/theme';

/**
 * Every text in the app: Readex Pro (the website's `body` style by default), `ink`, right to left. Pass a type
 * style and colours from lib/theme.ts in `style`.
 */
export function AppText({ style, ...props }: TextProps) {
  return <Text {...props} style={[type.body, { color: colors.ink, textAlign: 'right', writingDirection: 'rtl' }, style]} />;
}
