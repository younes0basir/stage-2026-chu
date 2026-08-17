/**
 * SuiviView — Suivi patient en temps réel (v2)
 *
 * • Recherche par CIN → GET /api/patients/public/tracking/:cin
 * • Stepper de parcours patient (Enregistré → Trié → En soin → Sorti)
 * • Heure estimée de consultation calculée depuis arrival_time + estimated_minutes
 * • Barre de countdown animée + toggle pause/auto
 * • Haptic feedback sur succès / erreur
 * • Pull-to-refresh natif
 * • État vide illustré avec instructions
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { trackingApi, TrackingData } from '@/services/api';

// ─── Config ───────────────────────────────────────────────────────────────────

const POLL_INTERVAL_S = 30;

const TERMINAL_STATUSES = new Set([
  'discharged',
  'transferred',
  'left_without_seen',
  'post_consultation',
]);

// ─── Status config ────────────────────────────────────────────────────────────

interface StatusCfg {
  label: string;
  color: string;
  bg: string;
  border: string;
  icon: string;
  step: number; // 0-3 for journey stepper
}

const STATUS_CFG: Record<string, StatusCfg> = {
  waiting:           { label: 'En attente de triage',        color: '#0ea5e9', bg: '#f0f9ff', border: '#bae6fd', icon: '⏳', step: 0 },
  registered:        { label: 'Enregistré',                  color: '#6366f1', bg: '#eef2ff', border: '#c7d2fe', icon: '📋', step: 0 },
  triaged:           { label: "Trié — En salle d'attente",   color: '#f59e0b', bg: '#fffbeb', border: '#fde68a', icon: '🩺', step: 1 },
  in_treatment:      { label: 'En consultation / traitement', color: '#10b981', bg: '#f0fdf4', border: '#6ee7b7', icon: '🏥', step: 2 },
  in_consultation:   { label: 'En consultation',              color: '#10b981', bg: '#f0fdf4', border: '#6ee7b7', icon: '👨‍⚕️', step: 2 },
  post_consultation: { label: 'Consultation terminée',        color: '#059669', bg: '#ecfdf5', border: '#6ee7b7', icon: '✅', step: 3 },
  discharged:        { label: 'Sortie autorisée 🏠',          color: '#059669', bg: '#ecfdf5', border: '#6ee7b7', icon: '🏠', step: 3 },
  admitted:          { label: 'Admis en service',             color: '#7c3aed', bg: '#f5f3ff', border: '#c4b5fd', icon: '🛏️', step: 3 },
  transferred:       { label: 'Transféré vers un autre service', color: '#64748b', bg: '#f8fafc', border: '#cbd5e1', icon: '🚑', step: 3 },
  left_without_seen: { label: 'Parti avant consultation',     color: '#94a3b8', bg: '#f8fafc', border: '#e2e8f0', icon: '🚶', step: 3 },
};

const PRIORITY_CFG: Record<string, { label: string; color: string; bg: string }> = {
  P1: { label: 'Priorité 1 — Immédiat',       color: '#dc2626', bg: '#fef2f2' },
  P2: { label: 'Priorité 2 — Urgent',          color: '#ea580c', bg: '#fff7ed' },
  P3: { label: 'Priorité 3 — Urgent différé',  color: '#d97706', bg: '#fffbeb' },
  P4: { label: 'Priorité 4 — Non urgent',      color: '#16a34a', bg: '#f0fdf4' },
  P5: { label: 'Priorité 5 — Prévu',           color: '#0891b2', bg: '#f0f9ff' },
};

const JOURNEY_STEPS = [
  { label: 'Arrivée',     icon: '📋' },
  { label: 'Triage',      icon: '🩺' },
  { label: 'En soin',     icon: '🏥' },
  { label: 'Sortie',      icon: '✅' },
];

function getStatusCfg(status: string): StatusCfg {
  return STATUS_CFG[status] ?? { label: status, color: '#6b7280', bg: '#f9fafb', border: '#e5e7eb', icon: '❓', step: 0 };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatWait(minutes: number | null): string {
  if (minutes == null || minutes <= 0) return '< 5 min';
  if (minutes < 60) return `~${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `~${h}h ${m}min` : `~${h}h`;
}

function getExpectedTime(arrivalTime: string, estimatedMinutes: number | null): string | null {
  if (!estimatedMinutes) return null;
  const d = new Date(new Date(arrivalTime).getTime() + estimatedMinutes * 60_000);
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatArrival(iso: string): string {
  return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function EmptyState() {
  return (
    <View style={es.container}>
      <Text style={es.emoji}>🏥</Text>
      <Text style={es.title}>Suivez votre visite</Text>
      <Text style={es.body}>
        {'Entrez votre numéro de carte d\'identité nationale (CIN) pour connaître votre statut en temps réel.'}
      </Text>
      <View style={es.hint}>
        <Text style={es.hintLabel}>Format CIN</Text>
        <Text style={es.hintValue}>Ex : AB123456 · CD789012</Text>
      </View>
    </View>
  );
}

const es = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24, gap: 14 },
  emoji: { fontSize: 64 },
  title: { fontSize: 20, fontWeight: '700', color: '#1e293b', textAlign: 'center' },
  body: { fontSize: 14, color: '#64748b', textAlign: 'center', lineHeight: 22 },
  hint: {
    backgroundColor: '#f1f5f9', borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12,
    alignItems: 'center', gap: 4,
  },
  hintLabel: { fontSize: 11, color: '#94a3b8', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  hintValue: { fontSize: 14, color: '#334155', fontWeight: '600' },
});

// ─────────────────────────────────────────────────────────────────────────────

interface JourneyStepperProps { step: number; color: string }

function JourneyStepper({ step, color }: JourneyStepperProps) {
  return (
    <View style={js.row}>
      {JOURNEY_STEPS.map((s, i) => {
        const done    = i < step;
        const current = i === step;
        const future  = i > step;
        return (
          <React.Fragment key={i}>
            {/* Step circle */}
            <View style={js.stepCol}>
              <View style={[
                js.circle,
                done    && { backgroundColor: color, borderColor: color },
                current && { borderColor: color, borderWidth: 2.5 },
                future  && js.circleFuture,
              ]}>
                <Text style={[js.circleText, (done || current) && { color: done ? '#fff' : color }]}>
                  {done ? '✓' : s.icon}
                </Text>
              </View>
              <Text style={[js.stepLabel, current && { color, fontWeight: '700' }, future && js.stepLabelFuture]}>
                {s.label}
              </Text>
            </View>
            {/* Connector */}
            {i < JOURNEY_STEPS.length - 1 && (
              <View style={[js.line, done && { backgroundColor: color }]} />
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const js = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center', gap: 0 },
  stepCol: { alignItems: 'center', gap: 6, width: 64 },
  circle: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#f1f5f9', borderWidth: 2, borderColor: '#e2e8f0',
    alignItems: 'center', justifyContent: 'center',
  },
  circleFuture: { backgroundColor: '#f8fafc', borderColor: '#e2e8f0' },
  circleText: { fontSize: 14, color: '#94a3b8' },
  stepLabel: { fontSize: 10, color: '#64748b', textAlign: 'center', lineHeight: 14 },
  stepLabelFuture: { color: '#cbd5e1' },
  line: {
    flex: 1, height: 2, backgroundColor: '#e2e8f0',
    marginTop: 17, // align with circle center
  },
});

// ─────────────────────────────────────────────────────────────────────────────

interface CountdownBarProps {
  countdown: number;
  total: number;
  refreshing: boolean;
  autoRefresh: boolean;
  onRefresh: () => void;
  onToggleAuto: () => void;
}

function CountdownBar({ countdown, total, refreshing, autoRefresh, onRefresh, onToggleAuto }: CountdownBarProps) {
  const pct = (countdown / total) * 100;
  return (
    <View style={cb.container}>
      {/* Progress track */}
      <View style={cb.track}>
        <View style={[cb.fill, { width: `${pct}%` as any }]} />
      </View>
      {/* Controls */}
      <View style={cb.controls}>
        <TouchableOpacity
          style={[cb.btn, refreshing && cb.btnDisabled]}
          onPress={onRefresh}
          disabled={refreshing}
        >
          {refreshing
            ? <ActivityIndicator size="small" color="#0a7ea4" />
            : <Text style={cb.btnText}>↻ Actualiser ({countdown}s)</Text>
          }
        </TouchableOpacity>
        <TouchableOpacity
          style={[cb.toggleBtn, autoRefresh ? cb.toggleBtnOn : cb.toggleBtnOff]}
          onPress={onToggleAuto}
        >
          <Text style={cb.toggleText}>{autoRefresh ? '🟢 Auto' : '⏸ Pause'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const cb = StyleSheet.create({
  container: { gap: 8 },
  track: {
    height: 4, borderRadius: 2, backgroundColor: '#e2e8f0', overflow: 'hidden',
  },
  fill: {
    height: '100%', borderRadius: 2, backgroundColor: '#0a7ea4',
  },
  controls: { flexDirection: 'row', gap: 8 },
  btn: {
    flex: 1, borderWidth: 1.5, borderColor: '#0a7ea4', borderRadius: 10,
    paddingVertical: 10, alignItems: 'center', minHeight: 40, justifyContent: 'center',
  },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: '#0a7ea4', fontWeight: '600', fontSize: 13 },
  toggleBtn: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, justifyContent: 'center' },
  toggleBtnOn: { backgroundColor: '#dcfce7' },
  toggleBtnOff: { backgroundColor: '#f1f5f9' },
  toggleText: { fontSize: 13, fontWeight: '600', color: '#374151' },
});

// ─── Main component ───────────────────────────────────────────────────────────

export default function SuiviView() {
  const [cin, setCin]                 = useState('');
  const [loading, setLoading]         = useState(false);
  const [refreshing, setRefreshing]   = useState(false);
  const [result, setResult]           = useState<TrackingData | null>(null);
  const [error, setError]             = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [countdown, setCountdown]     = useState(POLL_INTERVAL_S);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Card fade-in animation
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardTransY  = useRef(new Animated.Value(12)).current;

  // Stable ref to avoid stale closures in intervals
  const activeCinRef = useRef('');

  // ── Fetch ─────────────────────────────────────────────────────────────────
  const fetchTracking = useCallback(async (cinValue: string, silent = false) => {
    if (!cinValue?.trim()) return;
    if (silent) { setRefreshing(true); } else { setLoading(true); }
    try {
      const data = await trackingApi.getByCin(cinValue);
      setResult(data);
      setError('');
      setLastUpdated(new Date());
      if (!silent) {
        // Animate card in
        cardOpacity.setValue(0);
        cardTransY.setValue(16);
        Animated.parallel([
          Animated.timing(cardOpacity, { toValue: 1, duration: 320, useNativeDriver: true }),
          Animated.timing(cardTransY,  { toValue: 0, duration: 320, useNativeDriver: true }),
        ]).start();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erreur de connexion au serveur';
      if (!silent) {
        setError(msg);
        setResult(null);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    } finally {
      if (silent) { setRefreshing(false); } else { setLoading(false); }
    }
  }, [cardOpacity, cardTransY]);

  // ── Search ────────────────────────────────────────────────────────────────
  const handleSearch = useCallback(async () => {
    const val = cin.trim();
    if (!val) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    activeCinRef.current = val;
    setCountdown(POLL_INTERVAL_S);
    setError('');
    await fetchTracking(val, false);
  }, [cin, fetchTracking]);

  // ── Manual refresh ────────────────────────────────────────────────────────
  const handleRefresh = useCallback(async () => {
    if (!activeCinRef.current) return;
    setCountdown(POLL_INTERVAL_S);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await fetchTracking(activeCinRef.current, true);
  }, [fetchTracking]);

  // ── Clear search ──────────────────────────────────────────────────────────
  const handleClear = useCallback(() => {
    setCin('');
    setResult(null);
    setError('');
    activeCinRef.current = '';
    cardOpacity.setValue(0);
  }, [cardOpacity]);

  // ── Auto-refresh countdown ────────────────────────────────────────────────
  useEffect(() => {
    if (!result || !autoRefresh || TERMINAL_STATUSES.has(result.status)) return;
    const tick = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchTracking(activeCinRef.current, true);
          return POLL_INTERVAL_S;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [result, autoRefresh, fetchTracking]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const isTerminal    = result ? TERMINAL_STATUSES.has(result.status) : false;
  const statusCfg     = result ? getStatusCfg(result.status) : null;
  const priorityCfg   = result?.priority ? (PRIORITY_CFG[result.priority] ?? null) : null;
  const arrivalStr    = result?.arrival_time ? formatArrival(result.arrival_time) : null;
  const expectedTime  = result?.arrival_time
    ? getExpectedTime(result.arrival_time, result.estimated_minutes)
    : null;
  const updatedStr    = lastUpdated
    ? lastUpdated.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : null;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <ScrollView
      style={s.flex}
      contentContainerStyle={s.container}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        result && !isTerminal ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#0a7ea4"
            title="Actualisation..."
            titleColor="#0a7ea4"
          />
        ) : undefined
      }
    >

      {/* ── Search card ──────────────────────────────────────────────────── */}
      <View style={s.searchCard}>
        <Text style={s.searchLabel}>Numéro CIN</Text>
        <View style={s.searchRow}>
          <View style={s.inputWrapper}>
            <TextInput
              style={s.input}
              placeholder="Ex : AB123456"
              placeholderTextColor="#9ca3af"
              value={cin}
              onChangeText={setCin}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={handleSearch}
            />
            {cin.length > 0 && (
              <TouchableOpacity onPress={handleClear} style={s.clearBtn} hitSlop={12}>
                <Text style={s.clearText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={[s.searchBtn, (loading || !cin.trim()) && s.searchBtnDisabled]}
            onPress={handleSearch}
            disabled={loading || !cin.trim()}
          >
            {loading
              ? <ActivityIndicator color="#fff" size="small" />
              : <Text style={s.searchBtnText}>🔍</Text>
            }
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Error ────────────────────────────────────────────────────────── */}
      {!!error && (
        <View style={s.errorCard}>
          <Text style={s.errorIcon}>⚠️</Text>
          <View style={s.errorContent}>
            <Text style={s.errorTitle}>Dossier introuvable</Text>
            <Text style={s.errorBody}>{error}</Text>
          </View>
          <TouchableOpacity onPress={handleSearch} style={s.retryBtn}>
            <Text style={s.retryText}>Réessayer</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Empty state ───────────────────────────────────────────────────── */}
      {!result && !error && !loading && <EmptyState />}

      {/* ── Loading ──────────────────────────────────────────────────────── */}
      {loading && (
        <View style={s.loadingBox}>
          <ActivityIndicator size="large" color="#0a7ea4" />
          <Text style={s.loadingText}>Recherche en cours…</Text>
        </View>
      )}

      {/* ── Result card ───────────────────────────────────────────────────── */}
      {result && statusCfg && (
        <Animated.View style={[s.resultCard, { opacity: cardOpacity, transform: [{ translateY: cardTransY }] }]}>

          {/* Colored top bar */}
          <View style={[s.statusBar, { backgroundColor: statusCfg.color }]} />

          {/* Patient header */}
          <View style={s.patientHeader}>
            <View style={[s.avatarCircle, { backgroundColor: statusCfg.bg, borderColor: statusCfg.border }]}>
              <Text style={[s.avatarInitials, { color: statusCfg.color }]}>
                {(result.first_name?.[0] ?? '').toUpperCase()}{(result.last_name?.[0] ?? '').toUpperCase()}
              </Text>
            </View>
            <View style={s.patientInfo}>
              <Text style={s.patientName}>{result.first_name} {result.last_name}</Text>
              {arrivalStr && (
                <Text style={s.arrivalText}>Arrivée à {arrivalStr}</Text>
              )}
            </View>
          </View>

          {/* Status badge */}
          <View style={[s.statusBadge, { backgroundColor: statusCfg.bg, borderColor: statusCfg.border }]}>
            <Text style={s.statusIcon}>{statusCfg.icon}</Text>
            <Text style={[s.statusLabel, { color: statusCfg.color }]}>{statusCfg.label}</Text>
          </View>

          {/* Journey stepper */}
          <JourneyStepper step={statusCfg.step} color={statusCfg.color} />

          {/* Priority */}
          {priorityCfg && (
            <View style={[s.priorityBadge, { backgroundColor: priorityCfg.bg, borderColor: priorityCfg.color }]}>
              <View style={[s.priorityDot, { backgroundColor: priorityCfg.color }]} />
              <Text style={[s.priorityText, { color: priorityCfg.color }]}>{priorityCfg.label}</Text>
            </View>
          )}

          {/* Queue info grid (non-terminal) */}
          {!isTerminal && (result.queue_position != null || result.estimated_minutes != null) && (
            <View style={s.infoGrid}>
              {result.queue_position != null && (
                <View style={s.infoCell}>
                  <Text style={[s.infoCellValue, { color: statusCfg.color }]}>{result.queue_position}</Text>
                  <Text style={s.infoCellLabel}>Position{'\n'}en file</Text>
                </View>
              )}
              {result.estimated_minutes != null && (
                <View style={s.infoCell}>
                  <Text style={[s.infoCellValue, { color: statusCfg.color }]}>
                    {formatWait(result.estimated_minutes)}
                  </Text>
                  <Text style={s.infoCellLabel}>Attente{'\n'}estimée</Text>
                </View>
              )}
              {expectedTime && (
                <View style={s.infoCell}>
                  <Text style={[s.infoCellValue, { color: statusCfg.color, fontSize: 20 }]}>{expectedTime}</Text>
                  <Text style={s.infoCellLabel}>Heure{'\n'}prévue</Text>
                </View>
              )}
            </View>
          )}

          {/* Zone */}
          {result.zone_name && (
            <View style={s.zoneRow}>
              <Text style={s.zoneIcon}>📍</Text>
              <Text style={s.zoneText}>{result.zone_name}</Text>
            </View>
          )}

          {/* Terminal message */}
          {isTerminal && (
            <View style={[s.terminalBanner, { backgroundColor: statusCfg.bg, borderColor: statusCfg.border }]}>
              <Text style={s.terminalIcon}>{statusCfg.icon}</Text>
              <View>
                <Text style={[s.terminalTitle, { color: statusCfg.color }]}>Statut définitif</Text>
                <Text style={s.terminalBody}>La visite est clôturée. Aucune mise à jour automatique.</Text>
              </View>
            </View>
          )}

          {/* Countdown + refresh (active only) */}
          {!isTerminal && (
            <CountdownBar
              countdown={countdown}
              total={POLL_INTERVAL_S}
              refreshing={refreshing}
              autoRefresh={autoRefresh}
              onRefresh={handleRefresh}
              onToggleAuto={() => setAutoRefresh((v) => !v)}
            />
          )}

          {/* Last updated */}
          {updatedStr && (
            <Text style={s.updatedText}>
              {refreshing ? 'Actualisation…' : `Mis à jour à ${updatedStr}`}
            </Text>
          )}

          {/* New search link */}
          <TouchableOpacity onPress={handleClear} style={s.newSearchBtn}>
            <Text style={s.newSearchText}>🔄 Nouvelle recherche</Text>
          </TouchableOpacity>

        </Animated.View>
      )}

    </ScrollView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const shadow = Platform.select({
  ios:     { shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.1, shadowRadius: 10 },
  android: { elevation: 4 },
  default: {},
}) as object;

const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f1f5f9' },
  container: { padding: 16, gap: 14, paddingBottom: 40 },

  // Search
  searchCard: {
    backgroundColor: '#fff', borderRadius: 16, padding: 18,
    gap: 10, ...shadow,
  },
  searchLabel: { fontSize: 12, fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  inputWrapper: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12,
    backgroundColor: '#f8fafc', paddingHorizontal: 14,
  },
  input: { flex: 1, fontSize: 16, color: '#111827', paddingVertical: 12 },
  clearBtn: { padding: 4 },
  clearText: { fontSize: 14, color: '#94a3b8' },
  searchBtn: {
    width: 48, height: 48, backgroundColor: '#0a7ea4', borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', ...shadow,
  },
  searchBtnDisabled: { opacity: 0.45 },
  searchBtnText: { fontSize: 20 },

  // Error
  errorCard: {
    backgroundColor: '#fef2f2', borderWidth: 1, borderColor: '#fecaca',
    borderRadius: 14, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  errorIcon: { fontSize: 22 },
  errorContent: { flex: 1, gap: 2 },
  errorTitle: { fontSize: 14, fontWeight: '700', color: '#991b1b' },
  errorBody: { fontSize: 13, color: '#b91c1c', lineHeight: 18 },
  retryBtn: {
    backgroundColor: '#fecaca', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6,
  },
  retryText: { fontSize: 12, fontWeight: '700', color: '#991b1b' },

  // Loading
  loadingBox: { alignItems: 'center', paddingVertical: 40, gap: 14 },
  loadingText: { fontSize: 14, color: '#64748b' },

  // Result card
  resultCard: {
    backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden', gap: 16, ...shadow,
  },
  statusBar: { height: 5 },

  // Patient header
  patientHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 4 },
  avatarCircle: {
    width: 52, height: 52, borderRadius: 26, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarInitials: { fontSize: 18, fontWeight: '800' },
  patientInfo: { flex: 1, gap: 2 },
  patientName: { fontSize: 18, fontWeight: '800', color: '#111827' },
  arrivalText: { fontSize: 12, color: '#94a3b8' },

  // Status badge
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 20,
    borderWidth: 1, marginHorizontal: 20,
  },
  statusIcon: { fontSize: 24 },
  statusLabel: { fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'center' },

  // Priority
  priorityBadge: {
    flexDirection: 'row', alignItems: 'center', alignSelf: 'center',
    gap: 8, borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6,
  },
  priorityDot: { width: 8, height: 8, borderRadius: 4 },
  priorityText: { fontSize: 13, fontWeight: '600' },

  // Info grid
  infoGrid: { flexDirection: 'row', gap: 10, paddingHorizontal: 20 },
  infoCell: {
    flex: 1, backgroundColor: '#f8fafc', borderRadius: 14,
    padding: 14, alignItems: 'center', gap: 4,
  },
  infoCellValue: { fontSize: 24, fontWeight: '800' },
  infoCellLabel: { fontSize: 11, color: '#94a3b8', textAlign: 'center', lineHeight: 16 },

  // Zone
  zoneRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 20,
    backgroundColor: '#f1f5f9', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10,
  },
  zoneIcon: { fontSize: 16 },
  zoneText: { fontSize: 14, color: '#374151', fontWeight: '600', flex: 1 },

  // Terminal
  terminalBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginHorizontal: 20, borderRadius: 12, padding: 14, borderWidth: 1,
  },
  terminalIcon: { fontSize: 28 },
  terminalTitle: { fontSize: 14, fontWeight: '700' },
  terminalBody: { fontSize: 12, color: '#64748b', marginTop: 2 },

  // Footer
  updatedText: { fontSize: 11, color: '#cbd5e1', textAlign: 'center', paddingHorizontal: 20 },
  newSearchBtn: {
    marginHorizontal: 20, marginBottom: 6, paddingVertical: 12, borderRadius: 12,
    backgroundColor: '#f1f5f9', alignItems: 'center',
  },
  newSearchText: { fontSize: 14, color: '#475569', fontWeight: '600' },
});
