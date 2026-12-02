import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/** Temporary screen body until the step that builds this tab. */
export function Placeholder({ title }: { title: string }) {
  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.center}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.note}>قيد البناء</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 22, fontWeight: '700', color: '#1A1A1A' },
  note: { fontSize: 14, color: '#6B6B6B' },
});
