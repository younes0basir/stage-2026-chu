/**
 * Onglet Suivi — accessible depuis la zone staff après connexion.
 */
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SuiviView from '@/components/SuiviView';

export default function SuiviTab() {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.flex}>
      <View style={[styles.header, { paddingTop: insets.top + 14 }]}>
        <Text style={styles.title}>Suivi patient</Text>
        <Text style={styles.subtitle}>Entrez le numéro CIN pour localiser un patient</Text>
      </View>
      <SuiviView />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f1f5f9' },
  header: {
    backgroundColor: '#0a7ea4',
    paddingBottom: 20,
    paddingHorizontal: 20,
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 10 },
      android: { elevation: 6 },
      default: {},
    }),
  },
  title:    { fontSize: 22, fontWeight: '800', color: '#fff' },
  subtitle: { fontSize: 13, color: '#bae6fd', marginTop: 4 },
});
