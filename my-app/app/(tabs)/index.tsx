/**
 * Staff Home — dashboard with user info and real-time stats.
 */
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { dashboardApi, DashboardStats } from '@/services/api';

const ROLE_EMOJI: Record<string, string> = {
  Admin:        '⚙️',
  Receptionist: '🗂️',
  Nurse:        '👩‍⚕️',
  Doctor:       '🩺',
  Chief:        '📊',
};

interface StatCardProps {
  value: number | string;
  label: string;
  color: string;
}

function StatCard({ value, label, color }: StatCardProps) {
  return (
    <View style={[styles.statCard, { borderTopColor: color }]}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export default function HomeScreen() {
  const { user, token, logout } = useAuth();
  const [stats, setStats]         = useState<DashboardStats | null>(null);
  const [statsError, setStatsError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = async (silent = false) => {
    if (!token) return;
    if (!silent) setRefreshing(true);
    try {
      const data = await dashboardApi.getStats(token);
      setStats(data);
      setStatsError('');
    } catch (err: unknown) {
      setStatsError(err instanceof Error ? err.message : 'Erreur chargement stats');
    } finally {
      if (!silent) setRefreshing(false);
    }
  };

  useEffect(() => { loadStats(true); }, [token]);

  const roleEmoji = user?.roles?.[0] ? (ROLE_EMOJI[user.roles[0]] ?? '👤') : '👤';
  const roleLabel = user?.roles?.join(', ') ?? '—';

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => loadStats()} tintColor="#0a7ea4" />
      }
    >
      {/* User card */}
      <View style={styles.userCard}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarEmoji}>{roleEmoji}</Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>
            {user?.first_name} {user?.last_name}
          </Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>{roleLabel}</Text>
          </View>
        </View>
      </View>

      {/* Stats */}
      <Text style={styles.sectionTitle}>Statistiques du jour</Text>

      {statsError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️  {statsError}</Text>
        </View>
      ) : stats === null ? (
        <ActivityIndicator color="#0a7ea4" style={{ marginVertical: 20 }} />
      ) : (
        <View style={styles.statsGrid}>
          <StatCard
            value={stats.total_patients_today}
            label="Patients aujourd'hui"
            color="#0a7ea4"
          />
          <StatCard
            value={stats.active_visits}
            label="Visites actives"
            color="#7c3aed"
          />
          <StatCard
            value={stats.patients_in_queue}
            label="En file d'attente"
            color="#f59e0b"
          />
          <StatCard
            value={stats.available_doctors}
            label="Médecins dispo."
            color="#10b981"
          />
          <StatCard
            value={stats.available_nurses}
            label="Infirmiers dispo."
            color="#06b6d4"
          />
          <StatCard
            value={
              stats.average_wait_time != null
                ? `${Math.round(stats.average_wait_time)} min`
                : '—'
            }
            label="Attente moyenne"
            color="#f97316"
          />
        </View>
      )}

      {/* Logout */}
      <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
        <Text style={styles.logoutBtnText}>🚪  Se déconnecter</Text>
      </TouchableOpacity>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f1f5f9' },
  container: { padding: 16, gap: 16, paddingTop: 56 },

  // User card
  userCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12 },
      android: { elevation: 4 },
      default: {},
    }),
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarEmoji: { fontSize: 30 },
  userInfo: { flex: 1, gap: 4 },
  userName: { fontSize: 18, fontWeight: '700', color: '#111827' },
  userEmail: { fontSize: 13, color: '#6b7280' },
  roleBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#dbeafe',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 3,
    marginTop: 4,
  },
  roleBadgeText: { fontSize: 12, fontWeight: '600', color: '#1e40af' },

  // Section
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: -4,
  },

  // Stats grid
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderTopWidth: 3,
    alignItems: 'center',
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8 },
      android: { elevation: 2 },
      default: {},
    }),
  },
  statValue: { fontSize: 28, fontWeight: '800' },
  statLabel: { fontSize: 12, color: '#6b7280', marginTop: 4, textAlign: 'center' },

  // Error
  errorBox: {
    backgroundColor: '#fef2f2',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  errorText: { color: '#991b1b', fontSize: 14 },

  // Logout
  logoutBtn: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#fecaca',
    marginTop: 4,
  },
  logoutBtnText: { color: '#dc2626', fontWeight: '600', fontSize: 16 },
});
