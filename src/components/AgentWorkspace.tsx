import { BarChart3, Wrench } from 'lucide-react';
import {
  PRIORITE_COLORS,
  PRIORITE_LABELS,
  STATUT_SIGNALEMENT_COLORS,
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
} from '../constants';
import type { Service, SignalementSummary, Utilisateur } from '../types';

interface AgentWorkspaceProps {
  user: Utilisateur;
  signalements: SignalementSummary[];
  service: Service | null;
  stats: {
    totalAffectes: number;
    interventionsTerminees: number;
    interventionsEnCours: number;
  } | null;
  onSelectSignalement: (id: number) => void;
}

export function AgentWorkspace({
  user,
  signalements,
  service,
  stats,
  onSelectSignalement,
}: AgentWorkspaceProps) {
  return (
    <div className="space-y-6">
      <div className="p-5 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-700">
            Espace Agent de Service — {user.matricule}
          </div>
          <h2 className="text-lg font-semibold text-slate-900">
            {service?.nom ?? 'Service technique'}
          </h2>
          <p className="text-xs text-slate-500">{service?.description}</p>
        </div>

        {stats && (
          <div className="flex gap-4">
            <div className="px-4 py-2 rounded-lg bg-indigo-50 border border-indigo-200 text-center">
              <div className="text-lg font-bold text-indigo-900">{stats.totalAffectes}</div>
              <div className="text-[11px] text-indigo-700">Dossiers affectés</div>
            </div>
            <div className="px-4 py-2 rounded-lg bg-orange-50 border border-orange-200 text-center">
              <div className="text-lg font-bold text-orange-900">
                {stats.interventionsEnCours}
              </div>
              <div className="text-[11px] text-orange-700">Interventions actives</div>
            </div>
            <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-center">
              <div className="text-lg font-bold text-emerald-900">
                {stats.interventionsTerminees}
              </div>
              <div className="text-[11px] text-emerald-700">Terminées</div>
            </div>
          </div>
        )}
      </div>

      <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 flex items-center gap-2">
        <BarChart3 className="w-4 h-4 text-sky-700 shrink-0" />
        <span>
          Règle métier CiviTrack : vous pouvez programmer, démarrer, reporter, annuler et terminer
          des interventions sur les dossiers de votre service. La décision finale{' '}
          <strong>RESOLU</strong> appartient exclusivement à l’Administrateur central.
        </span>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
          <Wrench className="w-4 h-4 text-slate-600" />
          Signalements affectés à mon service ({signalements.length})
        </h3>

        {signalements.length === 0 ? (
          <div className="p-8 rounded-xl border border-slate-200 bg-white text-center text-sm text-slate-500">
            Aucun signalement actif affecté à votre service.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {signalements.map((s) => (
              <div
                key={s.id}
                onClick={() => onSelectSignalement(s.id)}
                className="p-4 rounded-xl border border-slate-200 bg-white hover:border-amber-400 cursor-pointer transition-colors space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
                      {s.reference}
                    </span>
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded border ${STATUT_SIGNALEMENT_COLORS[s.statut]}`}
                    >
                      {STATUT_SIGNALEMENT_LABELS[s.statut]}
                    </span>
                  </div>
                  {s.priorite && (
                    <span
                      className={`text-xs font-medium px-2 py-0.5 rounded border ${PRIORITE_COLORS[s.priorite]}`}
                    >
                      {PRIORITE_LABELS[s.priorite]}
                    </span>
                  )}
                </div>
                <div className="font-semibold text-slate-900 text-sm">{s.titre}</div>
                <div className="text-xs text-slate-500 flex flex-wrap gap-3">
                  <span>{TYPE_PROBLEME_LABELS[s.typeProbleme]}</span>
                  <span>{s.zoneNom}</span>
                </div>
                {s.hasTermineeIntervention && s.statut === 'AFFECTE_AU_SERVICE_COMPETENT' && (
                  <div className="text-[11px] text-emerald-700 font-medium">
                    Intervention terminée — en attente de validation RESOLU par l’administrateur
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
