/**
 * Visites actives — Nurse / Staff
 *
 * Affiche toutes les visites non terminées.
 * Permet à l'infirmier de terminer une visite :
 *   • Sortie autorisée  → POST /api/visits/:id/departure
 *   • Parti sans consultation → PUT /api/visits/:id/status { left_without_seen }
 */
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { visitsApi, ActiveVisit } from '@/services/api';

// ─── Priority config ──────────────────────────────────────────────────────────

const PRIORITY_COLOR: Record<string, string> = {
  P1: '#dc2626',
  P2: '#ea580c',
  P3: '#d97706',
  P4: '#16a34a',
  P5: '#0891b2',
};

const STATUS_LABEL: Record<string, string> = {
  waiting:           '⏳ En attente',
  triaged:           '🩺 Trié',
  in_treatment:      '🏥 En traitement',
  in_consultation:   '👨‍⚕️ En consultation',
  post_consultation: '✅ Post-consultation',
};

// ─── Visit card ───────────────────────────────────────────────────────────────

interface VisitCardProps {
  visit: ActiveVisit;
  onEnd: (visit: ActiveVisit) => void;
  busy: boolean;
}

function VisitCard({ visit, onEnd, busy }: VisitCardProps) {
  const priorityColor = visit.triage_priority
    ? (PRIORITY_COLOR[visit.triage_priority] ?? '#6b7280')
    : '#6b7280';
  const statusLabel = STATUS_LABEL[visit.status] ?? visit.status;
  const arrival = new Date(visit.arrival_time).toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <View style={[styles.card, { borderLeftColor: priorityColor }]}>

      {/* Header row */}
      <View style={styles.cardHeader}>
        <View style={styles.nameBlock}>
          <Text style={styles.patientName}>
            {visit.first_name} {visit.last_name}
          </Text>
          <Text style={styles.nationalId}>{visit.national_id}</Text>
        </View>
        {visit.triage_priority && (
          <View style={[styles.priorityBadge, { backgroundColor: priorityColor }]}>
            <Text style={styles.priorityText}>{visit.triage_priority}</Text>
          </View>
        )}
      </View>

      {/* Info row */}
      <View style={styles.infoRow}>
        <Text style={styles.infoChip}>🕐 {arrival}</Text>
        <Text style={styles.infoChip}>{statusLabel}</Text>
        {visit.zone_name ? (
          <Text style={styles.infoChip}>📍 {visit.zone_name}</Text>
        ) : null}
        {visit.queue_position != null ? (
          <Text style={styles.infoChip}>File #{visit.queue_position}</Text>
        ) : null}
      </View>

      {/* Chief complaint */}
      {!!visit.chief_complaint && (
        <Text style={styles.complaint} numberOfLines={2}>
          {visit.chief_complaint}
        </Text>
      )}

      {/* End visit button */}
      <TouchableOpacity
        style={[styles.endBtn, busy && styles.endBtnDisabled]}
        onPress={() => onEnd(visit)}
        disabled={busy}
      >
        <Text style={styles.endBtnText}>Terminer la visite</Text>
      </TouchableOpacity>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function VisitesScreen() {
  const { token } = useAuth();
  const [visits, setVisits]     = useState<ActiveVisit[]>([]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [busyId, setBusyId]     = useState<number | null>(null);

  // ── Load ────────────────────────────────────────────────────────────────────
  const load = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await visitsApi.getActive(token);
      // Sort: P1 first, then by arrival time
      data.sort((a, b) => {
        const pa = parseInt((a.triage_priority ?? 'P5').replace('P', ''));
        const pb = parseInt((b.triage_priority ?? 'P5').replace('P', ''));
        if (pa !== pb) return pa - pb;
        return new Date(a.arrival_time).getTime() - new Date(b.arrival_time).getTime();
      });
      setVisits(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  // ── End visit ───────────────────────────────────────────────────────────────
  const handleEnd = (visit: ActiveVisit) => {
    Alert.alert(
      'Terminer la visite',
      `${visit.first_name} ${visit.last_name}\n\nChoisissez le motif de clôture :`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: '🚶 Parti sans consultation',
          style: 'destructive',
          onPress: () => doEndVisit(visit, 'left_without_seen'),
        },
        {
          text: '🏠 Sortie autorisée',
          onPress: () => doEndVisit(visit, 'discharged'),
        },
      ],
    );
  };

  const doEndVisit = async (visit: ActiveVisit, mode: 'discharged' | 'left_without_seen') => {
    if (!token) return;
    setBusyId(visit.id);
    try {
      if (mode === 'discharged') {
        await visitsApi.discharge(visit.id, token);
      } else {
        await visitsApi.updateStatus(visit.id, 'left_without_seen', token);
      }
      // Remove from local list immediately for instant feedback
      setVisits((prev) => prev.filter((v) => v.id !== visit.id));
      Alert.alert(
        'Visite terminée',
        mode === 'discharged'
          ? `${visit.first_name} ${visit.last_name} a quitté l'établissement.`
          : `${visit.first_name} ${visit.last_name} marqué comme parti sans consultation.`,
      );
    } catch (err: unknown) {
      Alert.alert(
        'Erreur',
        err instanceof Error ? err.message : 'Impossible de terminer la visite.',
      );
    } finally {
      setBusyId(null);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <View style={styles.flex}>

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Visites actives</Text>
        <Text style={styles.headerSub}>
          {visits.length} visite{visits.length !== 1 ? 's' : ''} en cours
        </Text>
      </View>

      {!!error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️  {error}</Text>
        </View>
      )}

      <FlatList
        data={visits}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => load()}
            tintColor="#0a7ea4"
          />
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyIcon}>🎉</Text>
              <Text style={styles.emptyTitle}>Aucune visite active</Text>
              <Text style={styles.emptySub}>
                Tirez vers le bas pour actualiser
              </Text>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <VisitCard
            visit={item}
            onEnd={handleEnd}
            busy={busyId === item.id}
          />
        )}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f1f5f9' },

  header: {
    backgroundColor: '#0a7ea4',
    paddingTop: 56,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#fff' },
  headerSub:   { fontSize: 13, color: '#bae6fd', marginTop: 4 },

  listContent: { padding: 16, gap: 14 },

  // Card
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderLeftWidth: 4,
    gap: 10,
    ...Platform.select({
      ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8 },
      android: { elevation: 3 },
      default: {},
    }),
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  nameBlock:  { flex: 1, marginRight: 8 },
  patientName: { fontSize: 16, fontWeight: '700', color: '#111827' },
  nationalId:  { fontSize: 12, color: '#6b7280', marginTop: 1 },
  priorityBadge: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  priorityText: { color: '#fff', fontWeight: '800', fontSize: 13 },

  // Info chips
  infoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  infoChip: {
    fontSize: 12,
    color: '#374151',
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },

  complaint: { fontSize: 13, color: '#6b7280', fontStyle: 'italic' },

  // End button
  endBtn: {
    backgroundColor: '#fef2f2',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#fecaca',
    marginTop: 4,
  },
  endBtnDisabled: { opacity: 0.5 },
  endBtnText: { color: '#dc2626', fontWeight: '700', fontSize: 15 },

  // Error
  errorBox: {
    margin: 16,
    backgroundColor: '#fef2f2',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  errorText: { color: '#991b1b', fontSize: 14 },

  // Empty state
  emptyBox:   { flex: 1, alignItems: 'center', paddingTop: 80, gap: 10 },
  emptyIcon:  { fontSize: 48 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#374151' },
  emptySub:   { fontSize: 13, color: '#9ca3af' },
});
