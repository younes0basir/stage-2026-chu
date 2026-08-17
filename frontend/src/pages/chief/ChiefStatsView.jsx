/**
 * ChiefStatsView.jsx — Chief statistics and operational analytics
 * Styled to match Material 3 / Tailwind CSS (ReceptionistDashboard parity)
 */
import SidebarIcon from "../../components/layout/SidebarIcon";

export default function ChiefStatsView({ data }) {
  const live = data.live || {};
  const stats = data.stats || {};
  const saturation = data.saturation || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <SidebarIcon name="insights" size={28} color="currentColor" />
        <h2 className="text-[20px] font-bold text-primary tracking-tight">Rapport d&apos;efficacité opérationnelle</h2>
      </div>

      {/* Main KPI Card */}
      <div className="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant shadow-sm space-y-6">
        <div>
          <h3 className="text-[14px] font-bold text-on-surface-variant flex items-center gap-1.5 mb-1">
            <SidebarIcon name="trending_up" size={18} color="currentColor" />
            Indicateurs d&apos;activité PICU
          </h3>
          <p className="text-[12px] text-on-surface-variant">Rendement opérationnel et efficacité du flux des patients.</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Rotation des lits</span>
              <SidebarIcon name="sync" size={20} color="#10b981" />
            </div>
            <div className="text-[24px] font-extrabold text-primary">14.2 min</div>
            <p className="text-[10px] text-on-surface-variant mt-1">Temps moyen entre libération et ré-occupation</p>
          </div>

          <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Admission moyenne</span>
              <SidebarIcon name="login" size={20} color="#0ea5e9" />
            </div>
            <div className="text-[24px] font-extrabold text-primary">12 min</div>
            <p className="text-[10px] text-on-surface-variant mt-1">Délai d&apos;orientation après triage</p>
          </div>

          <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Patients par Heure</span>
              <SidebarIcon name="group" size={20} color="#f59e0b" />
            </div>
            <div className="text-[24px] font-extrabold text-primary">8.5 /h</div>
            <p className="text-[10px] text-on-surface-variant mt-1">Flux moyen d&apos;entrées sur la journée</p>
          </div>

          <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Acceptation IA</span>
              <SidebarIcon name="smart_toy" size={20} color="#8b5cf6" />
            </div>
            <div className="text-[24px] font-extrabold text-primary">92.4 %</div>
            <p className="text-[10px] text-on-surface-variant mt-1">Taux de validation des suggestions IA</p>
          </div>

          <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Précision de Triage</span>
              <SidebarIcon name="verified" size={20} color="#10b981" />
            </div>
            <div className="text-[24px] font-extrabold text-primary">98.1 %</div>
            <p className="text-[10px] text-on-surface-variant mt-1">Conformité aux protocoles de triage</p>
          </div>

          <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold text-on-surface-variant uppercase tracking-wider">Temps de Triage</span>
              <SidebarIcon name="timer" size={20} color="#f59e0b" />
            </div>
            <div className="text-[24px] font-extrabold text-primary">4.2 min</div>
            <p className="text-[10px] text-on-surface-variant mt-1">Durée moyenne de prise des constantes</p>
          </div>
        </div>
      </div>

      {/* Triage Recommendation Info Card */}
      <div className="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant shadow-sm flex items-start gap-4">
        <SidebarIcon name="lightbulb" size={28} color="#8b5cf6" style={{ marginTop: 2 }} />
        <div className="space-y-1">
          <h4 className="text-[14px] font-bold text-primary">Recommandation de Triage Intelligent</h4>
          <p className="text-[12px] text-on-surface-variant leading-relaxed">
            Le système de triage intelligent de la plateforme PICU utilise les symptômes enregistrés pour catégoriser les patients de P1 à P5 de manière automatisée. Les infirmiers coordonnateurs valident ou modifient ces décisions en temps réel afin de maintenir une haute précision.
          </p>
        </div>
      </div>
    </div>
  );
}
