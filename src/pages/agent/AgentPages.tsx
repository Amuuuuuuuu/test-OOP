import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../api';
import { LeafletMap } from '../../components/LeafletMap';
import {
  EmptyState,
  InterventionStatusBadge,
  MaterialIcon,
  PriorityBadge,
  StatCard,
  StatusBadge,
  formatDateFr,
} from '../../components/ui/CivicPrimitives';
import {
  STATUT_INTERVENTION_LABELS,
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
} from '../../constants';
import type { NavParams, RouteId } from '../../routes';
import type {
  AgentStats,
  Intervention,
  SignalementDetail,
  SignalementSummary,
  StatutIntervention,
  StatutSignalement,
  Utilisateur,
  ZoneGeographique,
} from '../../types';

interface ScheduleModalProps {
  eligibleSignalements: SignalementSummary[];
  initialSignalementId?: number;
  onClose: () => void;
  onScheduled: (created: Intervention) => Promise<void>;
}

function ScheduleInterventionModal({
  eligibleSignalements,
  initialSignalementId,
  onClose,
  onScheduled,
}: ScheduleModalProps) {
  const [idSignalement, setIdSignalement] = useState<number>(
    initialSignalementId || eligibleSignalements[0]?.id || 0
  );
  const [dateStr, setDateStr] = useState(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [dureeEstimee, setDureeEstimee] = useState(90);
  const [nomEquipe, setNomEquipe] = useState('Équipe Terrain A');
  const [observation, setObservation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!idSignalement || !nomEquipe.trim()) {
      setError('Sélectionnez un signalement et renseignez le nom de l’équipe.');
      return;
    }
    setBusy(true);
    try {
      const created = await api.scheduleIntervention(idSignalement, {
        dateProgrammation: new Date(dateStr).toISOString(),
        dureeEstimee: Number(dureeEstimee) || 60,
        nomEquipe: nomEquipe.trim(),
        observation: observation.trim() || undefined,
      });
      await onScheduled(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la programmation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-primary-navy/50 flex items-center justify-center p-4"
    >
      <form onSubmit={handleSubmit} className="ct-card w-full max-w-lg p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-border-subtle pb-3">
          <h3 className="font-display text-lg font-bold text-primary-navy">
            Programmer une intervention
          </h3>
          <button type="button" onClick={onClose} className="text-light-outline hover:text-primary-navy">
            <MaterialIcon name="close" size={20} />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-status-rejected-bg border border-status-rejected-border text-status-rejected text-xs font-bold">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-bold text-primary-navy mb-1">
            Signalement affecté *
          </label>
          <select
            value={idSignalement}
            onChange={(e) => setIdSignalement(Number(e.target.value))}
            className="ct-input"
            required
          >
            {eligibleSignalements.map((s) => (
              <option key={s.id} value={s.id}>
                {s.reference} — {s.titre}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-bold text-primary-navy mb-1">
              Date et heure *
            </label>
            <input
              type="datetime-local"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="ct-input"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-primary-navy mb-1">
              Durée estimée (min) *
            </label>
            <input
              type="number"
              min={15}
              max={1440}
              value={dureeEstimee}
              onChange={(e) => setDureeEstimee(Number(e.target.value))}
              className="ct-input font-mono-stat"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-primary-navy mb-1">
            Équipe mobilisée *
          </label>
          <input
            type="text"
            value={nomEquipe}
            onChange={(e) => setNomEquipe(e.target.value)}
            className="ct-input"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-bold text-primary-navy mb-1">
            Consignes / Observation
          </label>
          <textarea
            rows={2}
            value={observation}
            onChange={(e) => setObservation(e.target.value)}
            placeholder="Matériel requis, périmètre de sécurité..."
            className="ct-input"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="ct-btn-secondary">
            Annuler
          </button>
          <button type="submit" disabled={busy || eligibleSignalements.length === 0} className="ct-btn-primary">
            <MaterialIcon name="event_available" size={18} />
            <span>{busy ? 'Programmation...' : 'Confirmer'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

interface AgentWorkspaceProps {
  currentUser: Utilisateur;
  serviceSignalements: SignalementSummary[];
  serviceInterventions: Intervention[];
  agentStats: AgentStats | null;
  zones: ZoneGeographique[];
  onRefresh: () => Promise<void>;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}

export function AgentDashboardPage({
  currentUser,
  serviceSignalements,
  serviceInterventions,
  agentStats,
  onNavigate,
}: AgentWorkspaceProps) {
  const activeInterventions = useMemo(
    () =>
      serviceInterventions.filter(
        (i) => i.statut === 'EN_COURS' || i.statut === 'PLANIFIEE' || i.statut === 'REPORTEE'
      ),
    [serviceInterventions]
  );

  const pendingToSchedule = useMemo(
    () =>
      serviceSignalements.filter(
        (s) => s.statut === 'AFFECTE_AU_SERVICE_COMPETENT'
      ),
    [serviceSignalements]
  );

  return (
    <div className="space-y-6">
      <div className="ct-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-primary-blue">
            {agentStats?.service?.nom || 'Service Municipal'} • Matricule{' '}
            {currentUser.matricule || '—'}
          </div>
          <h2 className="font-display text-2xl font-bold text-primary-navy mt-1">
            Bonjour, {currentUser.prenom} {currentUser.nom}
          </h2>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Pilotez les signalements affectés à votre service et vos interventions terrain.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('SERVICE_REPORTS')}
            className="ct-btn-secondary"
          >
            <MaterialIcon name="inbox" size={18} />
            <span>Dossiers du service</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('INTERVENTIONS')}
            className="ct-btn-primary"
          >
            <MaterialIcon name="engineering" size={18} />
            <span>Gérer les interventions</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Signalements du service"
          value={agentStats?.totalSignalements ?? serviceSignalements.length}
          icon="inbox"
          tone="blue"
        />
        <StatCard
          label="À programmer"
          value={pendingToSchedule.length}
          icon="schedule"
          tone="indigo"
        />
        <StatCard
          label="Interventions en cours"
          value={agentStats?.interventionsEnCours ?? 0}
          icon="construction"
          tone="amber"
        />
        <StatCard
          label="Interventions terminées"
          value={agentStats?.interventionsTerminees ?? 0}
          icon="task_alt"
          tone="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 ct-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-primary-navy">
              Interventions planifiées et en cours
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('INTERVENTIONS')}
              className="text-xs font-bold text-primary-blue hover:underline cursor-pointer"
            >
              Tout voir
            </button>
          </div>
          {activeInterventions.length === 0 ? (
            <p className="p-6 text-sm text-light-on-surface-variant">
              Aucune intervention active ou planifiée actuellement.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {activeInterventions.slice(0, 5).map((itv) => {
                const sig = serviceSignalements.find((s) => s.id === itv.idSignalement);
                return (
                  <div
                    key={itv.id}
                    onClick={() =>
                      onNavigate('INTERVENTION_DETAIL', { idIntervention: itv.id })
                    }
                    className="p-4 hover:bg-light-surface-variant flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-stat text-xs font-bold text-primary-blue">
                          {sig?.reference || `SIG #${itv.idSignalement}`}
                        </span>
                        <InterventionStatusBadge statut={itv.statut} />
                      </div>
                      <p className="text-sm font-bold text-primary-navy truncate">
                        {sig?.titre || itv.nomEquipe}
                      </p>
                      <p className="text-xs text-light-on-surface-variant">
                        {itv.nomEquipe} • {formatDateFr(itv.dateProgrammation, true)} •{' '}
                        {itv.dureeEstimee} min
                      </p>
                    </div>
                    <MaterialIcon name="chevron_right" size={20} className="text-light-outline shrink-0" />
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 ct-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-primary-navy">
              Dossiers à programmer ({pendingToSchedule.length})
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('SERVICE_REPORTS')}
              className="text-xs font-bold text-primary-blue hover:underline cursor-pointer"
            >
              File du service
            </button>
          </div>
          {pendingToSchedule.length === 0 ? (
            <p className="p-6 text-sm text-light-on-surface-variant">
              Tous les dossiers affectés ont déjà une intervention programmée.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {pendingToSchedule.slice(0, 5).map((s) => (
                <div
                  key={s.id}
                  onClick={() => onNavigate('SERVICE_REPORTS')}
                  className="p-4 hover:bg-light-surface-variant space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-stat text-xs font-bold text-primary-blue">
                      {s.reference}
                    </span>
                    <PriorityBadge priorite={s.priorite || s.prioriteSuggeree} />
                  </div>
                  <p className="text-sm font-bold text-primary-navy truncate">{s.titre}</p>
                  <p className="text-xs text-light-on-surface-variant">{s.zoneNom}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function ServiceReportsPage({
  serviceSignalements,
  serviceInterventions,
  onRefresh,
  onNavigate,
}: {
  serviceSignalements: SignalementSummary[];
  serviceInterventions: Intervention[];
  onRefresh: () => Promise<void>;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}) {
  const [search, setSearch] = useState('');
  const [statutFilter, setStatutFilter] = useState<'ALL' | StatutSignalement>('ALL');
  const [scheduleTarget, setScheduleTarget] = useState<SignalementSummary | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return serviceSignalements.filter((s) => {
      if (statutFilter !== 'ALL' && s.statut !== statutFilter) return false;
      if (q) {
        const hay = `${s.reference} ${s.titre} ${s.zoneNom || ''} ${s.adresse || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [serviceSignalements, search, statutFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">
            Signalements du service
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Consultez les dossiers affectés à votre service et programmez des interventions.
          </p>
        </div>
      </div>

      <div className="ct-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par référence, titre, zone..."
          className="ct-input"
        />
        <select
          value={statutFilter}
          onChange={(e) => setStatutFilter(e.target.value as 'ALL' | StatutSignalement)}
          className="ct-input"
        >
          <option value="ALL">Tous les statuts</option>
          {(Object.keys(STATUT_SIGNALEMENT_LABELS) as StatutSignalement[]).map((st) => (
            <option key={st} value={st}>
              {STATUT_SIGNALEMENT_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="inbox"
          title="Aucun signalement dans votre service"
          description="Aucun dossier ne correspond aux critères sélectionnés."
        />
      ) : (
        <div className="ct-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-variant border-b border-border-subtle text-xs font-bold uppercase text-light-on-surface-variant">
                  <th className="py-3 px-4">Référence</th>
                  <th className="py-3 px-4">Signalement</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4">Priorité</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-sm">
                {filtered.map((s) => {
                  const linkedIntervention = serviceInterventions.find(
                    (i) => i.idSignalement === s.id
                  );
                  const canSchedule = s.statut === 'AFFECTE_AU_SERVICE_COMPETENT';
                  return (
                    <tr key={s.id} className="hover:bg-light-surface-variant/60">
                      <td className="py-3 px-4 font-mono-stat text-xs font-bold text-primary-blue">
                        {s.reference}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-primary-navy">{s.titre}</div>
                        <div className="text-xs text-light-on-surface-variant">{s.zoneNom}</div>
                      </td>
                      <td className="py-3 px-4 text-xs">{TYPE_PROBLEME_LABELS[s.typeProbleme]}</td>
                      <td className="py-3 px-4">
                        <StatusBadge statut={s.statut} short />
                      </td>
                      <td className="py-3 px-4">
                        <PriorityBadge priorite={s.priorite || s.prioriteSuggeree} />
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('PUBLIC_REPORT_DETAIL', { idSignalement: s.id })
                          }
                          className="ct-btn-secondary"
                        >
                          Dossier
                        </button>
                        {linkedIntervention ? (
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate('INTERVENTION_DETAIL', {
                                idIntervention: linkedIntervention.id,
                              })
                            }
                            className="ct-btn-teal"
                          >
                            Intervention
                          </button>
                        ) : (
                          canSchedule && (
                            <button
                              type="button"
                              onClick={() => setScheduleTarget(s)}
                              className="ct-btn-primary"
                            >
                              Programmer
                            </button>
                          )
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {scheduleTarget && (
        <ScheduleInterventionModal
          eligibleSignalements={[scheduleTarget]}
          initialSignalementId={scheduleTarget.id}
          onClose={() => setScheduleTarget(null)}
          onScheduled={async (created) => {
            await onRefresh();
            onNavigate('INTERVENTION_DETAIL', { idIntervention: created.id });
          }}
        />
      )}
    </div>
  );
}

export function InterventionsPage({
  serviceSignalements,
  serviceInterventions,
  onRefresh,
  onNavigate,
}: {
  serviceSignalements: SignalementSummary[];
  serviceInterventions: Intervention[];
  onRefresh: () => Promise<void>;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<'ALL' | StatutIntervention>('ALL');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const eligibleToSchedule = useMemo(
    () =>
      serviceSignalements.filter(
        (s) => s.statut === 'AFFECTE_AU_SERVICE_COMPETENT'
      ),
    [serviceSignalements]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return serviceInterventions.filter((itv) => {
      if (statusFilter !== 'ALL' && itv.statut !== statusFilter) return false;
      if (q) {
        const sig = serviceSignalements.find((s) => s.id === itv.idSignalement);
        const hay = `${itv.nomEquipe} ${sig?.reference || ''} ${sig?.titre || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [serviceInterventions, serviceSignalements, statusFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">Interventions</h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Planifiez, démarrez, reportez ou clôturez les interventions terrain de votre service.
          </p>
        </div>
        <button
          type="button"
          disabled={eligibleToSchedule.length === 0}
          onClick={() => setModalOpen(true)}
          className="ct-btn-primary"
        >
          <MaterialIcon name="add_circle" size={18} />
          <span>Programmer une intervention</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total interventions"
          value={serviceInterventions.length}
          icon="engineering"
          tone="blue"
        />
        <StatCard
          label="Planifiées / Reportées"
          value={
            serviceInterventions.filter(
              (i) => i.statut === 'PLANIFIEE' || i.statut === 'REPORTEE'
            ).length
          }
          icon="event"
          tone="indigo"
        />
        <StatCard
          label="En cours"
          value={serviceInterventions.filter((i) => i.statut === 'EN_COURS').length}
          icon="construction"
          tone="amber"
        />
        <StatCard
          label="Terminées"
          value={serviceInterventions.filter((i) => i.statut === 'TERMINEE').length}
          icon="task_alt"
          tone="green"
        />
      </div>

      <div className="ct-card p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par équipe ou référence..."
          className="ct-input"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | StatutIntervention)}
          className="ct-input"
        >
          <option value="ALL">Tous les statuts</option>
          {(Object.keys(STATUT_INTERVENTION_LABELS) as StatutIntervention[]).map((st) => (
            <option key={st} value={st}>
              {STATUT_INTERVENTION_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="engineering"
          title="Aucune intervention"
          description="Aucune intervention ne correspond aux filtres choisis."
        />
      ) : (
        <div className="ct-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-variant border-b border-border-subtle text-xs font-bold uppercase text-light-on-surface-variant">
                  <th className="py-3 px-4">Signalement</th>
                  <th className="py-3 px-4">Équipe</th>
                  <th className="py-3 px-4">Programmation</th>
                  <th className="py-3 px-4">Durée</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-sm">
                {filtered.map((itv) => {
                  const sig = serviceSignalements.find((s) => s.id === itv.idSignalement);
                  return (
                    <tr key={itv.id} className="hover:bg-light-surface-variant/60">
                      <td className="py-3 px-4">
                        <div className="font-mono-stat text-xs font-bold text-primary-blue">
                          {sig?.reference || `SIG #${itv.idSignalement}`}
                        </div>
                        <div className="font-bold text-primary-navy">
                          {sig?.titre || 'Signalement'}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-primary-navy">{itv.nomEquipe}</td>
                      <td className="py-3 px-4 text-xs text-light-on-surface-variant">
                        {formatDateFr(itv.dateProgrammation, true)}
                      </td>
                      <td className="py-3 px-4 font-mono-stat text-xs">{itv.dureeEstimee} min</td>
                      <td className="py-3 px-4">
                        <InterventionStatusBadge statut={itv.statut} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate('INTERVENTION_DETAIL', { idIntervention: itv.id })
                          }
                          className="ct-btn-primary"
                        >
                          Piloter
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <ScheduleInterventionModal
          eligibleSignalements={eligibleToSchedule}
          onClose={() => setModalOpen(false)}
          onScheduled={async (created) => {
            await onRefresh();
            onNavigate('INTERVENTION_DETAIL', { idIntervention: created.id });
          }}
        />
      )}
    </div>
  );
}

export function InterventionDetailPage({
  idIntervention,
  serviceInterventions,
  zones,
  onRefresh,
  onNavigate,
}: {
  idIntervention: number | undefined;
  serviceInterventions: Intervention[];
  zones: ZoneGeographique[];
  onRefresh: () => Promise<void>;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}) {
  const intervention = useMemo(
    () => serviceInterventions.find((i) => i.id === idIntervention) || null,
    [serviceInterventions, idIntervention]
  );

  const [detail, setDetail] = useState<SignalementDetail | null>(null);
  const [photoUrls, setPhotoUrls] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Action inputs
  const [descriptionTravaux, setDescriptionTravaux] = useState('');
  const [observation, setObservation] = useState('');
  const [nouvelleDate, setNouvelleDate] = useState(() =>
    new Date(Date.now() + 48 * 3600 * 1000).toISOString().slice(0, 16)
  );
  const [motifAnnulation, setMotifAnnulation] = useState('');
  const [travauxPartiels, setTravauxPartiels] = useState('');
  const [activeActionPanel, setActiveActionPanel] = useState<
    'NONE' | 'REPORTER' | 'TERMINER' | 'ANNULER'
  >('NONE');

  const loadLinkedSignalement = useCallback(async () => {
    if (!intervention) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const d = await api.getSignalementDetail(intervention.idSignalement, zones);
      setDetail(d);
      setDescriptionTravaux(intervention.descriptionTravaux || '');
      setObservation(intervention.observation || '');
      const map: Record<number, string> = {};
      await Promise.all(
        d.piecesJointes.map(async (pj) => {
          try {
            const c = await api.getPieceJointeContent(pj.id);
            if (c.dataUrl) map[pj.id] = c.dataUrl;
          } catch {
            // ignore
          }
        })
      );
      setPhotoUrls(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de chargement du signalement.');
    } finally {
      setLoading(false);
    }
  }, [intervention, zones]);

  useEffect(() => {
    loadLinkedSignalement();
  }, [loadLinkedSignalement]);

  const runAction = async (
    action: 'DEMARRER' | 'REPORTER' | 'ANNULER' | 'TERMINER'
  ) => {
    if (!intervention) return;
    setError(null);
    setFeedback(null);
    if (action === 'TERMINER' && !descriptionTravaux.trim()) {
      setError('Veuillez décrire les travaux réalisés avant de terminer l’intervention.');
      return;
    }
    if (action === 'ANNULER' && !motifAnnulation.trim()) {
      setError('Veuillez indiquer le motif d’annulation.');
      return;
    }
    if (
      action === 'ANNULER' &&
      intervention.statut === 'EN_COURS' &&
      !travauxPartiels.trim()
    ) {
      setError(
        'Une intervention déjà démarrée requiert le compte-rendu des travaux partiels.'
      );
      return;
    }

    setBusy(true);
    try {
      await api.interventionAction(intervention.idSignalement, intervention.id, action, {
        nouvelleDate: action === 'REPORTER' ? new Date(nouvelleDate).toISOString() : undefined,
        motif: action === 'ANNULER' ? motifAnnulation.trim() : undefined,
        travauxPartiels:
          action === 'ANNULER' && travauxPartiels.trim()
            ? travauxPartiels.trim()
            : undefined,
        descriptionTravaux:
          action === 'TERMINER' ? descriptionTravaux.trim() : undefined,
        observation: observation.trim() || undefined,
      });
      setActiveActionPanel('NONE');
      setFeedback('Statut de l’intervention mis à jour.');
      await onRefresh();
      await loadLinkedSignalement();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transition refusée.');
    } finally {
      setBusy(false);
    }
  };

  const handleUploadAfterPhoto = async (files: FileList | null) => {
    if (!intervention || !files?.length) return;
    const file = files[0];
    setBusy(true);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ''));
        r.onerror = () => reject(new Error('Lecture impossible'));
        r.readAsDataURL(file);
      });
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      await api.uploadPieceJointe({
        idSignalement: intervention.idSignalement,
        idIntervention: intervention.id,
        categoriePieceJointe: 'APRES_INTERVENTION',
        nomFichier: file.name,
        contentType: file.type,
        base64Data,
        description: 'Justificatif après intervention',
      });
      setFeedback('Photo après intervention ajoutée.');
      await loadLinkedSignalement();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur d’envoi.');
    } finally {
      setBusy(false);
    }
  };

  if (!intervention) {
    return (
      <div className="ct-card p-8 text-center space-y-3">
        <p className="font-display text-lg font-bold text-primary-navy">
          Intervention introuvable
        </p>
        <button
          type="button"
          onClick={() => onNavigate('INTERVENTIONS')}
          className="ct-btn-secondary"
        >
          Retour aux interventions
        </button>
      </div>
    );
  }

  const canStart =
    intervention.statut === 'PLANIFIEE' || intervention.statut === 'REPORTEE';
  const canFinish = intervention.statut === 'EN_COURS';
  const canCancel =
    intervention.statut === 'PLANIFIEE' ||
    intervention.statut === 'REPORTEE' ||
    intervention.statut === 'EN_COURS';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('INTERVENTIONS')}
          className="ct-btn-secondary"
        >
          <MaterialIcon name="arrow_back" size={16} />
          <span>Retour aux interventions</span>
        </button>

        <div className="flex flex-wrap gap-2">
          {canStart && (
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('DEMARRER')}
              className="ct-btn-primary"
            >
              <MaterialIcon name="play_arrow" size={18} />
              <span>Démarrer</span>
            </button>
          )}
          {canStart && (
            <button
              type="button"
              onClick={() => setActiveActionPanel('REPORTER')}
              className="ct-btn-secondary"
            >
              <MaterialIcon name="event_repeat" size={18} />
              <span>Reporter</span>
            </button>
          )}
          {canFinish && (
            <button
              type="button"
              onClick={() => setActiveActionPanel('TERMINER')}
              className="ct-btn-teal"
            >
              <MaterialIcon name="task_alt" size={18} />
              <span>Terminer l&apos;intervention</span>
            </button>
          )}
          {canCancel && (
            <button
              type="button"
              onClick={() => setActiveActionPanel('ANNULER')}
              className="ct-btn-danger"
            >
              <MaterialIcon name="cancel" size={18} />
              <span>Annuler</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-status-rejected-bg border border-status-rejected-border text-status-rejected text-sm font-bold">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-3.5 rounded-lg bg-status-resolved-bg border border-status-resolved-border text-status-resolved text-sm font-bold">
          {feedback}
        </div>
      )}

      {activeActionPanel === 'REPORTER' && (
        <div className="ct-card p-5 space-y-3 border-l-4 border-l-primary-blue">
          <h3 className="font-display text-base font-bold text-primary-navy">
            Reporter l&apos;intervention
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-primary-navy mb-1">
                Nouvelle date programmée *
              </label>
              <input
                type="datetime-local"
                value={nouvelleDate}
                onChange={(e) => setNouvelleDate(e.target.value)}
                className="ct-input"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-primary-navy mb-1">
                Observation
              </label>
              <input
                type="text"
                value={observation}
                onChange={(e) => setObservation(e.target.value)}
                placeholder="Raison du report..."
                className="ct-input"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveActionPanel('NONE')}
              className="ct-btn-secondary"
            >
              Fermer
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('REPORTER')}
              className="ct-btn-primary"
            >
              Confirmer le report
            </button>
          </div>
        </div>
      )}

      {activeActionPanel === 'TERMINER' && (
        <div className="ct-card p-5 space-y-3 border-l-4 border-l-secondary-teal">
          <h3 className="font-display text-base font-bold text-primary-navy">
            Clôturer l&apos;intervention terrain
          </h3>
          <p className="text-xs text-light-on-surface-variant">
            Note : La fin d&apos;intervention transmet le dossier à l&apos;administrateur pour
            décider de la résolution finale du signalement.
          </p>
          <div>
            <label className="block text-xs font-bold text-primary-navy mb-1">
              Description des travaux réalisés *
            </label>
            <textarea
              rows={3}
              value={descriptionTravaux}
              onChange={(e) => setDescriptionTravaux(e.target.value)}
              placeholder="Décrivez précisément l'intervention effectuée..."
              className="ct-input"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-primary-navy mb-1">
              Observation complémentaire
            </label>
            <input
              type="text"
              value={observation}
              onChange={(e) => setObservation(e.target.value)}
              className="ct-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveActionPanel('NONE')}
              className="ct-btn-secondary"
            >
              Fermer
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('TERMINER')}
              className="ct-btn-teal"
            >
              Valider la fin d&apos;intervention
            </button>
          </div>
        </div>
      )}

      {activeActionPanel === 'ANNULER' && (
        <div className="ct-card p-5 space-y-3 border-l-4 border-l-status-rejected">
          <h3 className="font-display text-base font-bold text-primary-navy">
            Annuler l&apos;intervention
          </h3>
          <div>
            <label className="block text-xs font-bold text-primary-navy mb-1">
              Motif d&apos;annulation *
            </label>
            <input
              type="text"
              value={motifAnnulation}
              onChange={(e) => setMotifAnnulation(e.target.value)}
              placeholder="Ex: Conditions météo, réallocation de matériel..."
              className="ct-input"
            />
          </div>
          {intervention.statut === 'EN_COURS' && (
            <div>
              <label className="block text-xs font-bold text-primary-navy mb-1">
                Travaux partiels déjà effectués * (obligatoire car en cours)
              </label>
              <textarea
                rows={2}
                value={travauxPartiels}
                onChange={(e) => setTravauxPartiels(e.target.value)}
                placeholder="Décrivez ce qui a été sécurisé ou commencé..."
                className="ct-input"
              />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveActionPanel('NONE')}
              className="ct-btn-secondary"
            >
              Fermer
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runAction('ANNULER')}
              className="ct-btn-danger"
            >
              Confirmer l&apos;annulation
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="ct-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono-stat text-xs font-bold text-primary-blue">
                  Intervention #{intervention.id}
                </span>
                <h1 className="font-display text-2xl font-bold text-primary-navy">
                  {intervention.nomEquipe}
                </h1>
              </div>
              <InterventionStatusBadge statut={intervention.statut} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle">
                <div className="text-[11px] font-bold uppercase text-light-on-surface-variant">
                  Programmée
                </div>
                <div className="font-bold text-primary-navy mt-0.5">
                  {formatDateFr(intervention.dateProgrammation, true)}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle">
                <div className="text-[11px] font-bold uppercase text-light-on-surface-variant">
                  Début réel
                </div>
                <div className="font-bold text-primary-navy mt-0.5">
                  {formatDateFr(intervention.dateDebut, true)}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle">
                <div className="text-[11px] font-bold uppercase text-light-on-surface-variant">
                  Fin réelle
                </div>
                <div className="font-bold text-primary-navy mt-0.5">
                  {formatDateFr(intervention.dateFin, true)}
                </div>
              </div>
            </div>

            {intervention.descriptionTravaux && (
              <div className="p-4 rounded-lg bg-light-surface-variant border border-border-subtle">
                <div className="text-xs font-bold uppercase text-light-on-surface-variant">
                  Compte-rendu des travaux
                </div>
                <p className="text-sm text-primary-navy mt-1">
                  {intervention.descriptionTravaux}
                </p>
              </div>
            )}
            {intervention.observation && (
              <div className="p-4 rounded-lg bg-light-surface-variant border border-border-subtle">
                <div className="text-xs font-bold uppercase text-light-on-surface-variant">
                  Observations
                </div>
                <p className="text-sm text-light-on-surface mt-1">{intervention.observation}</p>
              </div>
            )}
          </div>

          <div className="ct-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-primary-navy">
                Photos avant / après intervention
              </h2>
              <label className="ct-btn-secondary cursor-pointer">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => handleUploadAfterPhoto(e.target.files)}
                  className="hidden"
                />
                <MaterialIcon name="add_a_photo" size={16} />
                <span>Photo après travaux</span>
              </label>
            </div>
            {loading ? (
              <p className="text-sm text-light-on-surface-variant">Chargement...</p>
            ) : !detail?.piecesJointes.length ? (
              <p className="text-sm text-light-on-surface-variant">
                Aucune photographie rattachée pour le moment.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {detail.piecesJointes.map((pj) => (
                  <div
                    key={pj.id}
                    className="rounded-lg border border-border-subtle overflow-hidden bg-light-surface-variant"
                  >
                    {photoUrls[pj.id] ? (
                      <img
                        src={photoUrls[pj.id]}
                        alt={pj.nomFichier}
                        className="w-full h-40 object-cover"
                      />
                    ) : (
                      <div className="h-40 flex items-center justify-center text-light-outline">
                        <MaterialIcon name="image" size={28} />
                      </div>
                    )}
                    <div className="p-2.5 flex items-center justify-between text-xs">
                      <span className="font-bold text-primary-navy truncate">{pj.nomFichier}</span>
                      <span className="px-2 py-0.5 rounded bg-surface border border-border-subtle font-bold">
                        {pj.categoriePieceJointe === 'APRES_INTERVENTION' ? 'Après' : 'Avant'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {detail && (
            <div className="ct-card p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-stat text-xs font-bold text-primary-blue">
                  {detail.reference}
                </span>
                <StatusBadge statut={detail.statut} short />
              </div>
              <h2 className="font-display text-lg font-bold text-primary-navy">
                {detail.titre}
              </h2>
              <p className="text-xs text-light-on-surface-variant">{detail.description}</p>
              <LeafletMap
                signalements={[detail]}
                selectedId={detail.id}
                pickerPosition={{ lat: detail.latitude, lng: detail.longitude }}
                heightClass="h-[220px]"
              />
              <p className="text-xs text-light-on-surface-variant">
                {detail.zoneNom} • {detail.adresse || `${detail.latitude}, ${detail.longitude}`}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ServiceStatsPage({
  agentStats,
  serviceSignalements,
}: {
  agentStats: AgentStats | null;
  serviceSignalements: SignalementSummary[];
}) {
  const byStatus = useMemo(() => {
    const map = new Map<StatutSignalement, number>();
    for (const s of serviceSignalements) {
      map.set(s.statut, (map.get(s.statut) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [serviceSignalements]);

  const totalItv = agentStats?.totalInterventions ?? 0;
  const doneItv = agentStats?.interventionsTerminees ?? 0;
  const completionPct = totalItv > 0 ? Math.round((doneItv / totalItv) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-primary-navy">
          Statistiques du service
        </h1>
        <p className="text-sm text-light-on-surface-variant mt-0.5">
          {agentStats?.service?.nom || 'Indicateurs opérationnels du service'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Dossiers affectés"
          value={agentStats?.totalSignalements ?? serviceSignalements.length}
          icon="inbox"
          tone="blue"
        />
        <StatCard
          label="Total interventions"
          value={totalItv}
          icon="engineering"
          tone="indigo"
        />
        <StatCard
          label="En cours / Planifiées"
          value={
            (agentStats?.interventionsEnCours ?? 0) +
            (agentStats?.interventionsPlanifiees ?? 0)
          }
          icon="construction"
          tone="amber"
        />
        <StatCard
          label="Taux d'achèvement"
          value={`${completionPct}%`}
          sublabel={`${doneItv} terminée(s)`}
          icon="task_alt"
          tone="green"
        />
      </div>

      <div className="ct-card p-6 space-y-4">
        <h2 className="font-display text-lg font-semibold text-primary-navy">
          Répartition des signalements du service par statut
        </h2>
        {byStatus.length === 0 ? (
          <p className="text-sm text-light-on-surface-variant">Aucune donnée disponible.</p>
        ) : (
          <div className="space-y-3">
            {byStatus.map(([st, count]) => {
              const pct =
                serviceSignalements.length > 0
                  ? Math.round((count / serviceSignalements.length) * 100)
                  : 0;
              return (
                <div key={st} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-primary-navy">{STATUT_SIGNALEMENT_LABELS[st]}</span>
                    <span className="font-mono-stat text-primary-blue">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-light-surface-variant overflow-hidden">
                    <div
                      className="h-full bg-primary-blue rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
