import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space, type } from '../lib/theme';
import { AppText } from './AppText';
import { BrandMark } from './brand/BrandMark';

/** Temporary screen body until the step that builds this tab. */
export function Placeholder({ title }: { title: string }) {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <BrandMark kind="seal" width={56} />
        <AppText style={[type.title, styles.text]}>{title}</AppText>
        <AppText style={[type.label, styles.text, styles.muted]}>قريباً</AppText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ground },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space[3] },
  text: { textAlign: 'center' },
  muted: { color: colors.inkMuted },
});
