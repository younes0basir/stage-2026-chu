/**
 * PatientTrackingPage.jsx — Suivi patient en direct (public, sans auth)
 *
 * Comportement
 * ────────────
 * • Recherche par CIN → GET /api/patients/public/tracking/:cin
 * • Auto-refresh toutes les POLL_INTERVAL_S secondes tant que la visite est
 *   active (arrêt automatique sur statuts terminaux: discharged/transferred/…)
 * • Mise à jour en place : le résultat se rafraîchit sans re-saisir le CIN
 * • Countdown + bouton refresh manuel + toggle pause auto
 * • Statuts alignés avec la contrainte DB chk_visit_status
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import logoImg from '../assets/logo.png';

// ─── Config ───────────────────────────────────────────────────────────────────

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const POLL_INTERVAL_S = 30;

/** Statuts qui ne changeront plus → on arrête le polling */
const TERMINAL_STATUSES = new Set([
  'discharged',
  'transferred',
  'left_without_seen',
]);

/** Mapping statut DB → label + couleur + icône */
const STATUS_CFG = {
  waiting:           { label: "En attente de triage",           color: '#0ea5e9', bg: '#f0f9ff', icon: '⏳' },
  registered:        { label: "Enregistré — En attente",         color: '#6366f1', bg: '#eef2ff', icon: '📋' },
  triaged:           { label: "Trié — En salle d'attente",       color: '#f59e0b', bg: '#fffbeb', icon: '🩺' },
  in_treatment:      { label: "En consultation / traitement",    color: '#10b981', bg: '#f0fdf4', icon: '🏥' },
  in_consultation:   { label: "En consultation",                 color: '#10b981', bg: '#f0fdf4', icon: '👨‍⚕️' },
  post_consultation: { label: "Consultation terminée",           color: '#059669', bg: '#ecfdf5', icon: '✅' },
  discharged:        { label: "Sortie autorisée",                color: '#059669', bg: '#ecfdf5', icon: '🏠' },
  admitted:          { label: "Admis en service",                color: '#7c3aed', bg: '#f5f3ff', icon: '🛏️' },
  transferred:       { label: "Transféré",                       color: '#64748b', bg: '#f8fafc', icon: '🚑' },
  left_without_seen: { label: "Parti avant consultation",        color: '#94a3b8', bg: '#f8fafc', icon: '🚶' },
};

function getStatusCfg(status) {
  return STATUS_CFG[status] || { label: status, color: '#6b7280', bg: '#f9fafb', icon: '❓' };
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function PatientTrackingPage() {
  const [cin, setCin]               = useState('');
  const [loading, setLoading]       = useState(false);
  const [result, setResult]         = useState(null);
  const [error, setError]           = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);
  const [countdown, setCountdown]   = useState(POLL_INTERVAL_S);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  /** CIN actif (celui du résultat affiché) — stocké dans un ref pour éviter
   *  les closures périmées dans les setInterval */
  const activeCinRef = useRef('');

  // ── Core fetch ─────────────────────────────────────────────────────────────
  const fetchTracking = useCallback(async (cinValue, { silent = false } = {}) => {
    if (!cinValue?.trim()) return;
    silent ? setRefreshing(true) : setLoading(true);
    try {
      const res  = await fetch(`${API_BASE}/patients/public/tracking/${cinValue.trim()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Erreur de connexion au serveur');
      setResult(json.data);
      setError('');
      setLastUpdated(new Date());
    } catch (err) {
      if (!silent) setError(err.message);
    } finally {
      silent ? setRefreshing(false) : setLoading(false);
    }
  }, []);

  // ── Initial search ─────────────────────────────────────────────────────────
  async function handleSearch(e) {
    e.preventDefault();
    if (!cin.trim()) return;
    activeCinRef.current = cin.trim();
    setCountdown(POLL_INTERVAL_S);
    await fetchTracking(cin.trim());
  }

  // ── Manual refresh ─────────────────────────────────────────────────────────
  async function handleManualRefresh() {
    if (!activeCinRef.current) return;
    setCountdown(POLL_INTERVAL_S);
    await fetchTracking(activeCinRef.current, { silent: true });
  }

  // ── Auto-refresh countdown + silent poll ───────────────────────────────────
  useEffect(() => {
    if (!result || !autoRefresh || TERMINAL_STATUSES.has(result.status)) return;

    const tick = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchTracking(activeCinRef.current, { silent: true });
          return POLL_INTERVAL_S;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(tick);
  }, [result, autoRefresh, fetchTracking]);

  // ── Derived ────────────────────────────────────────────────────────────────
  const isTerminal  = result ? TERMINAL_STATUSES.has(result.status) : false;
  const statusCfg   = result ? getStatusCfg(result.status) : null;
  const arrivalTime = result?.arrival_time
    ? new Date(result.arrival_time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : null;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gray-50 font-sans flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-lg">

        {/* ── Logo + Titre ──────────────────────────────────────────────── */}
        <div className="flex flex-col items-center mb-10">
          <div className="bg-white p-4 rounded-2xl shadow-md w-48 mb-6">
            <img src={logoImg} alt="CHU Hassan II Logo" className="w-full h-auto object-contain" />
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 text-center">
            Suivi Patient en Direct
          </h1>
          <p className="text-gray-500 text-center mt-2 text-sm">
            Consultez votre statut en temps réel aux Urgences du CHU Hassan II.
          </p>
          {/* Live indicator */}
          <div className="flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-green-50 border border-green-200">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs font-semibold text-green-700">
              Mise à jour automatique · toutes les {POLL_INTERVAL_S} s
            </span>
          </div>
        </div>

        {/* ── Carte de recherche ────────────────────────────────────────── */}
        <div className="bg-white rounded-2xl shadow-xl p-8 mb-6 border border-gray-100">
          <form onSubmit={handleSearch}>
            <label htmlFor="cin" className="block text-sm font-semibold text-gray-700 mb-2">
              Votre CIN (Carte d'Identité Nationale)
            </label>
            <div className="flex gap-3">
              <input
                id="cin"
                type="text"
                value={cin}
                onChange={(e) => setCin(e.target.value.toUpperCase())}
                placeholder="Ex: CD123456"
                required
                className="flex-1 px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-gray-900
                           placeholder:text-gray-400 text-lg uppercase outline-none transition-all
                           focus:border-sky-500 focus:ring-3 focus:ring-sky-100 hover:border-gray-300"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 rounded-xl text-white font-bold text-base transition-all
                           duration-200 shadow-lg shadow-sky-500/30 disabled:opacity-60
                           disabled:cursor-not-allowed hover:-translate-y-0.5"
                style={{ background: 'linear-gradient(135deg, #0369a1, #0ea5e9)' }}
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10"
                        stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Recherche…
                  </span>
                ) : 'Rechercher'}
              </button>
            </div>
          </form>

          {/* ── Erreur ────────────────────────────────────────────────── */}
          {error && (
            <div className="mt-6 p-4 rounded-xl bg-red-50 border border-red-100 flex items-start gap-3 text-red-700">
              <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732
                     4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <p className="text-sm">{error}</p>
            </div>
          )}

          {/* ── Résultat ──────────────────────────────────────────────── */}
          {result && (
            <div className="mt-8 pt-6 border-t border-gray-100">

              {/* Patient header + contrôles live */}
              <div className="flex items-start justify-between gap-3 mb-5">
                {/* Identité */}
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-full bg-sky-100 flex items-center
                                  justify-center text-sky-600 shrink-0">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xl font-bold text-gray-900 truncate">
                      {result.first_name} {result.last_name}
                    </h3>
                    {arrivalTime && (
                      <p className="text-sm text-gray-500">Arrivé(e) à {arrivalTime}</p>
                    )}
                  </div>
                </div>

                {/* Contrôles refresh */}
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  {!isTerminal && (
                    <>
                      {/* Bouton refresh + countdown */}
                      <button
                        onClick={handleManualRefresh}
                        disabled={refreshing}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                                   bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100
                                   transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <svg
                          className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                          fill="none" viewBox="0 0 24 24" stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11
                               11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        {refreshing ? 'Actualisation…' : `Actualiser (${countdown}s)`}
                      </button>

                      {/* Toggle auto-refresh */}
                      <button
                        onClick={() => setAutoRefresh((v) => !v)}
                        className={`text-xs px-2.5 py-0.5 rounded-full border font-semibold
                                    transition-colors cursor-pointer
                                    ${autoRefresh
                                      ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
                                      : 'bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100'
                                    }`}
                      >
                        {autoRefresh ? '🟢 Auto' : '⏸ Pause'}
                      </button>
                    </>
                  )}

                  {/* Heure de dernière mise à jour */}
                  {lastUpdated && (
                    <span className="text-xs text-gray-400">
                      Mis à jour {lastUpdated.toLocaleTimeString('fr-FR', {
                        hour: '2-digit', minute: '2-digit', second: '2-digit',
                      })}
                    </span>
                  )}
                </div>
              </div>

              {/* Carte statut */}
              <div
                className="rounded-xl p-4 mb-4 border flex items-center gap-3 transition-all duration-300"
                style={{ background: statusCfg.bg, borderColor: `${statusCfg.color}35` }}
              >
                <span className="text-3xl leading-none">{statusCfg.icon}</span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide mb-0.5"
                     style={{ color: statusCfg.color }}>
                    Statut actuel
                  </p>
                  <p className="text-base font-bold" style={{ color: statusCfg.color }}>
                    {statusCfg.label}
                  </p>
                  {result.zone_name && (
                    <p className="text-sm text-gray-600 mt-0.5">
                      Zone : <span className="font-semibold">{result.zone_name}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Appelé → "c'est votre tour" */}
              {result.called_at && (
                <div className="rounded-xl p-5 bg-green-50 border border-green-200 text-center">
                  <p className="text-2xl mb-1">🎉</p>
                  <p className="text-base font-bold text-green-800">C'est votre tour !</p>
                  <p className="text-sm text-green-600 mt-1">
                    Veuillez vous diriger vers votre zone d'affectation.
                  </p>
                </div>
              )}

              {/* En attente (non appelé, non terminal) */}
              {!result.called_at && !isTerminal && (
                <div className="rounded-xl p-4 bg-orange-50 border border-orange-200">
                  <p className="text-xs text-orange-600 font-semibold uppercase tracking-wide mb-2">
                    Dans la file d'attente
                  </p>
                  {result.queue_position != null ? (
                    <p className="text-2xl font-bold text-orange-700 mb-1">
                      {result.queue_position}
                      <span className="text-sm font-normal text-orange-600 ml-1.5">
                        personne{result.queue_position !== 1 ? 's' : ''} avant vous
                      </span>
                    </p>
                  ) : (
                    <p className="text-sm font-semibold text-orange-700 mb-1">
                      En cours d'évaluation
                    </p>
                  )}
                  {result.estimated_minutes != null && (
                    <p className="text-sm text-orange-800 font-medium">
                      ⏱ Temps estimé : ~{result.estimated_minutes} min
                    </p>
                  )}
                </div>
              )}

              {/* Notice statut terminal */}
              {isTerminal && (
                <p className="text-xs text-center text-gray-400 mt-4">
                  La mise à jour automatique est désactivée — statut final.
                </p>
              )}
            </div>
          )}
        </div>

        {/* ── Lien pro ──────────────────────────────────────────────────── */}
        <div className="text-center">
          <Link to="/login" className="text-sm text-sky-600 hover:text-sky-700 font-semibold">
            Accès Professionnel de Santé →
          </Link>
        </div>
      </div>
    </div>
  );
}
