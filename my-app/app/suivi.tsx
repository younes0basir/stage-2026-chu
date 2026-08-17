/**
 * /suivi — Suivi public (sans authentification)
 * Accessible depuis l'écran de connexion via "Suivre ma visite".
 */
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import SuiviView from '@/components/SuiviView';

export default function SuiviPublicScreen() {
  const insets = useSafeAreaInsets();
  const router  = useRouter();

  return (
    <View style={styles.flex}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <View style={styles.headerInner}>
          <Text style={styles.hospitalIcon}>🏥</Text>
          <View>
            <Text style={styles.headerTitle}>Suivi de ma visite</Text>
            <Text style={styles.headerSub}>CHU Hassan II — Fès</Text>
          </View>
        </View>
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
    gap: 10,
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 10 },
      android: { elevation: 6 },
      default: {},
    }),
  },
  headerInner: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { paddingVertical: 4 },
  backIcon: { fontSize: 22, color: '#fff', fontWeight: '600' },
  hospitalIcon: { fontSize: 32 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#fff' },
  headerSub:   { fontSize: 12, color: '#bae6fd', marginTop: 2 },
});
