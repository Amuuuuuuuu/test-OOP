import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../api';
import { LeafletMap } from '../../components/LeafletMap';
import {
  ContestationStatusBadge,
  EmptyState,
  InterventionStatusBadge,
  MaterialIcon,
  PriorityBadge,
  StatCard,
  StatusBadge,
  formatDateFr,
} from '../../components/ui/CivicPrimitives';
import {
  PRIORITE_LABELS,
  STATUT_CONTESTATION_META,
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
} from '../../constants';
import type { NavParams, RouteId } from '../../routes';
import type {
  Contestation,
  GlobalStats,
  Priorite,
  Service,
  SignalementDetail,
  SignalementSummary,
  StatutContestation,
  StatutSignalement,
  TypeProbleme,
  ZoneGeographique,
} from '../../types';

export function AdminDashboardPage({
  adminSignalements,
  contestations,
  globalStats,
  zones,
  services,
  onNavigate,
}: {
  adminSignalements: SignalementSummary[];
  contestations: Contestation[];
  globalStats: GlobalStats | null;
  zones: ZoneGeographique[];
  services: Service[];
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}) {
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TypeProbleme>('ALL');
  const [serviceFilter, setServiceFilter] = useState('ALL');

  const filtered = useMemo(() => {
    return adminSignalements.filter((s) => {
      if (zoneFilter !== 'ALL' && String(s.idZone) !== zoneFilter) return false;
      if (typeFilter !== 'ALL' && s.typeProbleme !== typeFilter) return false;
      if (serviceFilter !== 'ALL' && String(s.serviceAffecteId || '') !== serviceFilter)
        return false;
      return true;
    });
  }, [adminSignalements, zoneFilter, typeFilter, serviceFilter]);

  const counts = useMemo(() => {
    const enAttente = filtered.filter((s) => s.statut === 'EN_ATTENTE_VALIDATION').length;
    const actifs = filtered.filter(
      (s) =>
        s.statut === 'INTERVENTION_PROGRAMMEE' || s.statut === 'EN_COURS_INTERVENTION'
    ).length;
    const resolus = filtered.filter((s) => s.statut === 'RESOLU').length;
    const pendingContest = contestations.filter(
      (c) => c.statutContestation === 'EN_ATTENTE'
    ).length;
    return {
      total: filtered.length,
      enAttente,
      actifs,
      resolus,
      pendingContest,
    };
  }, [filtered, contestations]);

  const byStatus = useMemo(() => {
    const map = new Map<StatutSignalement, number>();
    for (const s of filtered) {
      map.set(s.statut, (map.get(s.statut) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const recentPending = useMemo(
    () =>
      filtered
        .filter((s) => s.statut === 'EN_ATTENTE_VALIDATION')
        .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation))
        .slice(0, 5),
    [filtered]
  );

  return (
    <div className="space-y-6">
      <div className="ct-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
          className="ct-input"
          aria-label="Filtrer par zone"
        >
          <option value="ALL">Toutes les zones</option>
          {zones.map((z) => (
            <option key={z.id} value={String(z.id)}>
              {z.nom}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | TypeProbleme)}
          className="ct-input"
          aria-label="Filtrer par catégorie"
        >
          <option value="ALL">Toutes les catégories</option>
          {(Object.keys(TYPE_PROBLEME_LABELS) as TypeProbleme[]).map((t) => (
            <option key={t} value={t}>
              {TYPE_PROBLEME_LABELS[t]}
            </option>
          ))}
        </select>
        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value)}
          className="ct-input"
          aria-label="Filtrer par service"
        >
          <option value="ALL">Tous les services</option>
          {services.map((sv) => (
            <option key={sv.id} value={String(sv.id)}>
              {sv.nom}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label="Total signalements"
          value={counts.total}
          sublabel={globalStats ? `${globalStats.total} global` : undefined}
          icon="list_alt"
          tone="blue"
        />
        <StatCard
          label="À valider"
          value={counts.enAttente}
          icon="hourglass_empty"
          tone="indigo"
        />
        <StatCard
          label="Interventions actives"
          value={counts.actifs}
          icon="construction"
          tone="amber"
        />
        <StatCard
          label="Résolus"
          value={counts.resolus}
          icon="check_circle"
          tone="green"
        />
        <StatCard
          label="Contestations en attente"
          value={counts.pendingContest}
          icon="gavel"
          tone="red"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 ct-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-primary-navy">
              File de validation prioritaire
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('ALL_REPORTS', { tab: 'validation' })}
              className="text-xs font-bold text-primary-blue hover:underline cursor-pointer"
            >
              Traiter la file ({counts.enAttente})
            </button>
          </div>
          {recentPending.length === 0 ? (
            <p className="p-6 text-sm text-light-on-surface-variant">
              Aucun signalement en attente de validation pour ces filtres.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {recentPending.map((s) => (
                <div
                  key={s.id}
                  onClick={() =>
                    onNavigate('ALL_REPORTS', { idSignalement: s.id, tab: 'validation' })
                  }
                  className="p-4 hover:bg-light-surface-variant flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-stat text-xs font-bold text-primary-blue">
                        {s.reference}
                      </span>
                      <PriorityBadge priorite={s.prioriteSuggeree} />
                    </div>
                    <p className="text-sm font-bold text-primary-navy truncate">{s.titre}</p>
                    <p className="text-xs text-light-on-surface-variant">
                      {TYPE_PROBLEME_LABELS[s.typeProbleme]} • {s.zoneNom} •{' '}
                      {formatDateFr(s.dateCreation)}
                    </p>
                  </div>
                  <MaterialIcon name="chevron_right" size={20} className="text-light-outline shrink-0" />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 ct-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-primary-navy">
              Répartition par statut
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('GLOBAL_STATS')}
              className="text-xs font-bold text-primary-blue hover:underline cursor-pointer"
            >
              Analytique →
            </button>
          </div>
          {byStatus.length === 0 ? (
            <p className="text-sm text-light-on-surface-variant">Aucune donnée.</p>
          ) : (
            <div className="space-y-2.5">
              {byStatus.map(([st, cnt]) => {
                const pct = filtered.length ? Math.round((cnt / filtered.length) * 100) : 0;
                return (
                  <div key={st} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-primary-navy">{STATUT_SIGNALEMENT_LABELS[st]}</span>
                      <span className="font-mono-stat text-primary-blue">
                        {cnt} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-light-surface-variant overflow-hidden">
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
        </section>
      </div>
    </div>
  );
}

export function AllReportsPage({
  adminSignalements,
  zones,
  services,
  initialTab,
  initialSignalementId,
  onRefresh,
  onNavigate,
}: {
  adminSignalements: SignalementSummary[];
  zones: ZoneGeographique[];
  services: Service[];
  initialTab?: string;
  initialSignalementId?: number;
  onRefresh: () => Promise<void>;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}) {
  const [tab, setTab] = useState<'ALL' | 'VALIDATION'>(
    initialTab === 'validation' ? 'VALIDATION' : 'ALL'
  );
  const [viewMode, setViewMode] = useState<'TABLE' | 'MAP'>('TABLE');
  const [search, setSearch] = useState('');
  const [statutFilter, setStatutFilter] = useState<'ALL' | StatutSignalement>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TypeProbleme>('ALL');
  const [zoneFilter, setZoneFilter] = useState('ALL');

  const [selectedId, setSelectedId] = useState<number | null>(initialSignalementId || null);
  const [detail, setDetail] = useState<SignalementDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Action states inside drawer
  const [actionMode, setActionMode] = useState<
    'NONE' | 'VALIDATE' | 'REJECT' | 'DUPLICATE' | 'RESOLVE' | 'ASSIGN'
  >('NONE');
  const [prioriteFinal, setPrioriteFinal] = useState<Priorite>('MOYENNE');
  const [commentText, setCommentText] = useState('');
  const [rejectMotif, setRejectMotif] = useState('');
  const [originalId, setOriginalId] = useState<number>(0);
  const [assignServiceId, setAssignServiceId] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (initialTab === 'validation') setTab('VALIDATION');
  }, [initialTab]);

  useEffect(() => {
    if (initialSignalementId) setSelectedId(initialSignalementId);
  }, [initialSignalementId]);

  const loadDetail = useCallback(
    async (id: number) => {
      setDetailLoading(true);
      setActionMode('NONE');
      setError(null);
      try {
        const d = await api.getSignalementDetail(id, zones);
        setDetail(d);
        setPrioriteFinal(d.priorite || d.prioriteSuggeree || 'MOYENNE');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erreur de chargement.');
      } finally {
        setDetailLoading(false);
      }
    },
    [zones]
  );

  useEffect(() => {
    if (selectedId) {
      loadDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, loadDetail]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return adminSignalements.filter((s) => {
      if (tab === 'VALIDATION' && s.statut !== 'EN_ATTENTE_VALIDATION') return false;
      if (tab === 'ALL' && statutFilter !== 'ALL' && s.statut !== statutFilter) return false;
      if (typeFilter !== 'ALL' && s.typeProbleme !== typeFilter) return false;
      if (zoneFilter !== 'ALL' && String(s.idZone) !== zoneFilter) return false;
      if (q) {
        const hay = `${s.reference} ${s.titre} ${s.zoneNom || ''} ${s.adresse || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [adminSignalements, tab, statutFilter, typeFilter, zoneFilter, search]);

  const eligibleServices = useMemo(() => {
    if (!detail) return [];
    return services.filter(
      (sv) =>
        sv.actif &&
        (sv.competences || []).includes(detail.typeProbleme) &&
        (sv.zoneIds || []).includes(detail.idZone)
    );
  }, [services, detail]);

  const duplicateCandidates = useMemo(() => {
    if (!detail) return [];
    return adminSignalements.filter(
      (s) => s.id !== detail.id && s.statut !== 'REJETE' && s.statut !== 'DOUBLON'
    );
  }, [adminSignalements, detail]);

  const handleAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      if (actionMode === 'VALIDATE') {
        await api.validateSignalement(detail.id, prioriteFinal, commentText.trim() || undefined);
        setFeedback('Signalement validé.');
      } else if (actionMode === 'REJECT') {
        if (!rejectMotif.trim()) throw new Error('Le motif de rejet est obligatoire.');
        await api.rejectSignalement(detail.id, rejectMotif.trim());
        setFeedback('Signalement rejeté.');
      } else if (actionMode === 'DUPLICATE') {
        if (!originalId) throw new Error('Sélectionnez le signalement original.');
        await api.markDuplicate(detail.id, originalId, commentText.trim() || undefined);
        setFeedback('Marqué comme doublon.');
      } else if (actionMode === 'ASSIGN') {
        if (!assignServiceId) throw new Error('Sélectionnez un service éligible.');
        await api.assignService(detail.id, assignServiceId, commentText.trim() || undefined);
        setFeedback('Affectation enregistrée.');
      } else if (actionMode === 'RESOLVE') {
        await api.resolveSignalement(detail.id, commentText.trim() || undefined);
        setFeedback('Signalement marqué comme résolu.');
      }
      setCommentText('');
      setRejectMotif('');
      setActionMode('NONE');
      await onRefresh();
      await loadDetail(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action refusée.');
    } finally {
      setBusy(false);
    }
  };

  const pendingCount = adminSignalements.filter(
    (s) => s.statut === 'EN_ATTENTE_VALIDATION'
  ).length;

  const canResolve =
    detail &&
    detail.statut !== 'RESOLU' &&
    detail.statut !== 'REJETE' &&
    detail.statut !== 'DOUBLON' &&
    detail.interventions.some((i) => i.statut === 'TERMINEE') &&
    !detail.interventions.some((i) => i.statut === 'EN_COURS' || i.statut === 'PLANIFIEE');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">
            Gestion des signalements
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Validez, rejetez, fusionnez les doublons, affectez aux services et prononcez la
            résolution.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('TABLE')}
            className={viewMode === 'TABLE' ? 'ct-btn-primary' : 'ct-btn-secondary'}
          >
            <MaterialIcon name="table_rows" size={18} />
            <span>Tableau</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('MAP')}
            className={viewMode === 'MAP' ? 'ct-btn-primary' : 'ct-btn-secondary'}
          >
            <MaterialIcon name="map" size={18} />
            <span>Carte</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-3">
        <button
          type="button"
          onClick={() => setTab('ALL')}
          className={`px-4 py-2 rounded-lg text-sm font-bold cursor-pointer ${
            tab === 'ALL'
              ? 'bg-primary-blue text-white'
              : 'bg-surface border border-border-subtle text-primary-navy'
          }`}
        >
          Tous les signalements ({adminSignalements.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('VALIDATION')}
          className={`px-4 py-2 rounded-lg text-sm font-bold cursor-pointer ${
            tab === 'VALIDATION'
              ? 'bg-primary-blue text-white'
              : 'bg-surface border border-border-subtle text-primary-navy'
          }`}
        >
          File de validation ({pendingCount})
        </button>
      </div>

      {/* Filters */}
      <div className="ct-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher..."
          className="ct-input"
        />
        <select
          value={statutFilter}
          disabled={tab === 'VALIDATION'}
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
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | TypeProbleme)}
          className="ct-input"
        >
          <option value="ALL">Toutes les catégories</option>
          {(Object.keys(TYPE_PROBLEME_LABELS) as TypeProbleme[]).map((t) => (
            <option key={t} value={t}>
              {TYPE_PROBLEME_LABELS[t]}
            </option>
          ))}
        </select>
        <select
          value={zoneFilter}
          onChange={(e) => setZoneFilter(e.target.value)}
          className="ct-input"
        >
          <option value="ALL">Toutes les zones</option>
          {zones.map((z) => (
            <option key={z.id} value={String(z.id)}>
              {z.nom}
            </option>
          ))}
        </select>
      </div>

      {viewMode === 'MAP' ? (
        <div className="ct-card p-4">
          <LeafletMap
            signalements={filtered}
            selectedId={selectedId}
            onSelectSignalement={(id) => setSelectedId(id)}
            heightClass="h-[500px]"
          />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="list_alt"
          title="Aucun signalement"
          description="Aucun dossier ne correspond aux critères sélectionnés."
        />
      ) : (
        <div className="ct-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-variant border-b border-border-subtle text-xs font-bold uppercase text-light-on-surface-variant">
                  <th className="py-3 px-4">Référence</th>
                  <th className="py-3 px-4">Titre & Zone</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4">Priorité</th>
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-sm">
                {filtered.map((s) => (
                  <tr
                    key={s.id}
                    className={`hover:bg-light-surface-variant/60 ${
                      selectedId === s.id ? 'bg-light-primary-container/30' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-mono-stat text-xs font-bold text-primary-blue whitespace-nowrap">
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
                    <td className="py-3 px-4 text-xs text-light-on-surface-variant">
                      {s.serviceAffecteNom || '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedId(s.id)}
                        className="ct-btn-primary"
                      >
                        Examiner
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inspection & Decision Panel */}
      {selectedId && (
        <div className="ct-card p-6 space-y-5 border-2 border-primary-blue/40">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle pb-4">
            <div>
              {detail && (
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-mono-stat text-sm font-bold text-primary-blue">
                    {detail.reference}
                  </span>
                  <StatusBadge statut={detail.statut} />
                  <PriorityBadge priorite={detail.priorite || detail.prioriteSuggeree} />
                </div>
              )}
              <h2 className="font-display text-xl font-bold text-primary-navy">
                {detail ? detail.titre : 'Chargement du dossier...'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="ct-btn-secondary"
            >
              <MaterialIcon name="close" size={16} />
              <span>Fermer</span>
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-status-rejected-bg border border-status-rejected-border text-status-rejected text-xs font-bold">
              {error}
            </div>
          )}
          {feedback && (
            <div className="p-3 rounded-lg bg-status-resolved-bg border border-status-resolved-border text-status-resolved text-xs font-bold">
              {feedback}
            </div>
          )}

          {detailLoading || !detail ? (
            <p className="text-sm text-light-on-surface-variant">Chargement...</p>
          ) : (
            <div className="space-y-5">
              <p className="text-sm text-light-on-surface">{detail.description}</p>

              {/* Decision Action Toolbar */}
              <div className="flex flex-wrap gap-2">
                {detail.statut === 'EN_ATTENTE_VALIDATION' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActionMode('VALIDATE')}
                      className="ct-btn-primary"
                    >
                      <MaterialIcon name="verified" size={18} />
                      <span>Valider</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOriginalId(duplicateCandidates[0]?.id || 0);
                        setActionMode('DUPLICATE');
                      }}
                      className="ct-btn-secondary"
                    >
                      <MaterialIcon name="content_copy" size={18} />
                      <span>Marquer doublon</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActionMode('REJECT')}
                      className="ct-btn-danger"
                    >
                      <MaterialIcon name="cancel" size={18} />
                      <span>Rejeter</span>
                    </button>
                  </>
                )}

                {(detail.statut === 'VALIDE' ||
                  detail.statut === 'AFFECTE_AU_SERVICE_COMPETENT') && (
                  <button
                    type="button"
                    onClick={() => {
                      setAssignServiceId(eligibleServices[0]?.id || 0);
                      setActionMode('ASSIGN');
                    }}
                    className="ct-btn-teal"
                  >
                    <MaterialIcon name="assignment_ind" size={18} />
                    <span>
                      {detail.statut === 'VALIDE'
                        ? 'Affecter à un service'
                        : 'Réaffecter le service'}
                    </span>
                  </button>
                )}

                {canResolve && (
                  <button
                    type="button"
                    onClick={() => setActionMode('RESOLVE')}
                    className="ct-btn-teal"
                  >
                    <MaterialIcon name="check_circle" size={18} />
                    <span>Prononcer la résolution</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onNavigate('PUBLIC_REPORT_DETAIL', { idSignalement: detail.id })
                  }
                  className="ct-btn-secondary"
                >
                  <MaterialIcon name="open_in_new" size={16} />
                  <span>Vue publique complète</span>
                </button>
              </div>

              {actionMode !== 'NONE' && (
                <form
                  onSubmit={handleAction}
                  className="p-4 rounded-xl bg-light-surface-variant border border-border-default space-y-3"
                >
                  {actionMode === 'VALIDATE' && (
                    <div>
                      <label className="block text-xs font-bold text-primary-navy mb-1">
                        Priorité finale retenue
                      </label>
                      <select
                        value={prioriteFinal}
                        onChange={(e) => setPrioriteFinal(e.target.value as Priorite)}
                        className="ct-input"
                      >
                        {(Object.keys(PRIORITE_LABELS) as Priorite[]).map((p) => (
                          <option key={p} value={p}>
                            {PRIORITE_LABELS[p]}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {actionMode === 'REJECT' && (
                    <div>
                      <label className="block text-xs font-bold text-primary-navy mb-1">
                        Motif du rejet *
                      </label>
                      <textarea
                        rows={2}
                        value={rejectMotif}
                        onChange={(e) => setRejectMotif(e.target.value)}
                        placeholder="Précisez la raison du rejet..."
                        className="ct-input"
                        required
                      />
                    </div>
                  )}

                  {actionMode === 'DUPLICATE' && (
                    <div>
                      <label className="block text-xs font-bold text-primary-navy mb-1">
                        Signalement original *
                      </label>
                      <select
                        value={originalId}
                        onChange={(e) => setOriginalId(Number(e.target.value))}
                        className="ct-input"
                      >
                        {duplicateCandidates.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.reference} — {c.titre}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {actionMode === 'ASSIGN' && (
                    <div>
                      <label className="block text-xs font-bold text-primary-navy mb-1">
                        Service éligible (compétence + zone) *
                      </label>
                      {eligibleServices.length === 0 ? (
                        <p className="text-xs font-bold text-status-rejected">
                          Aucun service actif ne couvre à la fois ce type de problème et cette zone.
                          Configurez la couverture dans Gestion des services.
                        </p>
                      ) : (
                        <select
                          value={assignServiceId}
                          onChange={(e) => setAssignServiceId(Number(e.target.value))}
                          className="ct-input"
                        >
                          {eligibleServices.map((sv) => (
                            <option key={sv.id} value={sv.id}>
                              {sv.nom}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}

                  {actionMode !== 'REJECT' && (
                    <div>
                      <label className="block text-xs font-bold text-primary-navy mb-1">
                        Commentaire administratif (optionnel)
                      </label>
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        className="ct-input"
                      />
                    </div>
                  )}

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActionMode('NONE')}
                      className="ct-btn-secondary"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={busy || (actionMode === 'ASSIGN' && eligibleServices.length === 0)}
                      className="ct-btn-primary"
                    >
                      {busy ? 'Traitement...' : 'Confirmer la décision'}
                    </button>
                  </div>
                </form>
              )}

              {detail.interventions.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase text-light-on-surface-variant">
                    Interventions ({detail.interventions.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {detail.interventions.map((itv) => (
                      <div
                        key={itv.id}
                        className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-primary-navy">{itv.nomEquipe}</span>
                          <InterventionStatusBadge statut={itv.statut} />
                        </div>
                        {itv.descriptionTravaux && (
                          <p className="text-light-on-surface">{itv.descriptionTravaux}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function AssignmentsPage({
  adminSignalements,
  services,
  onRefresh,
}: {
  adminSignalements: SignalementSummary[];
  services: Service[];
  onRefresh: () => Promise<void>;
}) {
  const assignable = useMemo(
    () =>
      adminSignalements.filter(
        (s) => s.statut === 'VALIDE' || s.statut === 'AFFECTE_AU_SERVICE_COMPETENT'
      ),
    [adminSignalements]
  );

  const [selectedId, setSelectedId] = useState<number>(assignable[0]?.id || 0);
  const [idService, setIdService] = useState<number>(0);
  const [commentaire, setCommentaire] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const currentSig = useMemo(
    () => assignable.find((s) => s.id === selectedId) || assignable[0] || null,
    [assignable, selectedId]
  );

  const eligibleServices = useMemo(() => {
    if (!currentSig) return [];
    return services.filter(
      (sv) =>
        sv.actif &&
        (sv.competences || []).includes(currentSig.typeProbleme) &&
        (sv.zoneIds || []).includes(currentSig.idZone)
    );
  }, [services, currentSig]);

  useEffect(() => {
    if (eligibleServices.length > 0 && !eligibleServices.some((s) => s.id === idService)) {
      setIdService(eligibleServices[0].id);
    } else if (eligibleServices.length === 0) {
      setIdService(0);
    }
  }, [eligibleServices, idService]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSig || !idService) return;
    setBusy(true);
    setFeedback(null);
    try {
      await api.assignService(currentSig.id, idService, commentaire.trim() || undefined);
      setCommentaire('');
      setFeedback({
        type: 'ok',
        text: `Dossier ${currentSig.reference} affecté avec succès.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Affectation refusée.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-primary-navy">
          Affectations aux services
        </h1>
        <p className="text-sm text-light-on-surface-variant mt-0.5">
          Seuls les services actifs disposant de la compétence et de la couverture géographique
          requises peuvent recevoir un dossier.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-lg border text-sm font-bold ${
            feedback.type === 'ok'
              ? 'bg-status-resolved-bg border-status-resolved-border text-status-resolved'
              : 'bg-status-rejected-bg border-status-rejected-border text-status-rejected'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 ct-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border-subtle bg-light-surface-variant font-display text-base font-bold text-primary-navy">
            Dossiers prêts pour affectation ({assignable.length})
          </div>
          {assignable.length === 0 ? (
            <div className="p-6 text-sm text-light-on-surface-variant">
              Aucun signalement validé en attente d&apos;affectation.
            </div>
          ) : (
            <div className="divide-y divide-border-subtle">
              {assignable.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`w-full text-left p-4 hover:bg-light-surface-variant flex items-center justify-between gap-3 cursor-pointer ${
                    currentSig?.id === s.id ? 'bg-light-primary-container/40' : ''
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-stat text-xs font-bold text-primary-blue">
                        {s.reference}
                      </span>
                      <StatusBadge statut={s.statut} short />
                      <PriorityBadge priorite={s.priorite || s.prioriteSuggeree} />
                    </div>
                    <p className="text-sm font-bold text-primary-navy truncate">{s.titre}</p>
                    <p className="text-xs text-light-on-surface-variant">
                      {TYPE_PROBLEME_LABELS[s.typeProbleme]} • {s.zoneNom}
                      {s.serviceAffecteNom ? ` • Actuel : ${s.serviceAffecteNom}` : ''}
                    </p>
                  </div>
                  <MaterialIcon name="chevron_right" size={18} className="text-light-outline shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 ct-card p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-primary-navy">
            Décision d&apos;affectation
          </h2>
          {!currentSig ? (
            <p className="text-sm text-light-on-surface-variant">
              Sélectionnez un signalement à gauche.
            </p>
          ) : (
            <form onSubmit={handleAssign} className="space-y-4">
              <div className="p-3.5 rounded-lg bg-light-surface-variant border border-border-subtle text-xs space-y-1">
                <div className="font-mono-stat font-bold text-primary-blue">
                  {currentSig.reference}
                </div>
                <div className="font-bold text-primary-navy text-sm">{currentSig.titre}</div>
                <div className="text-light-on-surface-variant">
                  Compétence requise : <strong>{TYPE_PROBLEME_LABELS[currentSig.typeProbleme]}</strong>
                </div>
                <div className="text-light-on-surface-variant">
                  Zone : <strong>{currentSig.zoneNom}</strong>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1.5">
                  Services éligibles ({eligibleServices.length})
                </label>
                {eligibleServices.length === 0 ? (
                  <p className="text-xs font-bold text-status-rejected">
                    Aucun service actif ne couvre cette compétence dans cette zone.
                  </p>
                ) : (
                  <select
                    value={idService}
                    onChange={(e) => setIdService(Number(e.target.value))}
                    className="ct-input"
                  >
                    {eligibleServices.map((sv) => (
                      <option key={sv.id} value={sv.id}>
                        {sv.nom}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-sm font-bold text-primary-navy mb-1.5">
                  Instructions au service
                </label>
                <textarea
                  rows={2}
                  value={commentaire}
                  onChange={(e) => setCommentaire(e.target.value)}
                  placeholder="Consignes ou délai attendu..."
                  className="ct-input"
                />
              </div>

              <button
                type="submit"
                disabled={busy || eligibleServices.length === 0}
                className="ct-btn-teal w-full"
              >
                <MaterialIcon name="assignment_ind" size={18} />
                <span>{busy ? 'Enregistrement...' : 'Valider l’affectation'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function ContestationsPage({
  contestations,
  onRefresh,
  onNavigate,
}: {
  contestations: Contestation[];
  onRefresh: () => Promise<void>;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}) {
  const [filter, setFilter] = useState<'ALL' | StatutContestation>('ALL');
  const [selected, setSelected] = useState<Contestation | null>(null);
  const [decisionText, setDecisionText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      contestations.filter(
        (c) => filter === 'ALL' || c.statutContestation === filter
      ),
    [contestations, filter]
  );

  const counts = useMemo(
    () => ({
      pending: contestations.filter((c) => c.statutContestation === 'EN_ATTENTE').length,
      accepted: contestations.filter((c) => c.statutContestation === 'ACCEPTEE').length,
      rejected: contestations.filter((c) => c.statutContestation === 'REJETEE').length,
    }),
    [contestations]
  );

  const handleDecision = async (decision: 'ACCEPTEE' | 'REJETEE') => {
    if (!selected) return;
    if (!decisionText.trim()) {
      setError('Veuillez saisir la justification de votre décision.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await api.processContestation(selected.id, decision, decisionText.trim());
      setDecisionText('');
      setSelected(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du traitement.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-primary-navy">
          Traitement des contestations
        </h1>
        <p className="text-sm text-light-on-surface-variant mt-0.5">
          Accepter une contestation réouvre automatiquement le signalement associé au statut
          « Validé ».
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="En attente" value={counts.pending} icon="hourglass_empty" tone="amber" />
        <StatCard label="Acceptées" value={counts.accepted} icon="check_circle" tone="green" />
        <StatCard label="Rejetées" value={counts.rejected} icon="cancel" tone="red" />
      </div>

      <div className="flex flex-wrap gap-2">
        {(['ALL', 'EN_ATTENTE', 'ACCEPTEE', 'REJETEE'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
              filter === st
                ? 'bg-primary-blue text-white'
                : 'bg-surface border border-border-subtle text-primary-navy'
            }`}
          >
            {st === 'ALL' ? 'Toutes' : STATUT_CONTESTATION_META[st].label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="gavel"
          title="Aucune contestation"
          description="Aucune contestation ne correspond à ce filtre."
        />
      ) : (
        <div className="ct-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-variant border-b border-border-subtle text-xs font-bold uppercase text-light-on-surface-variant">
                  <th className="py-3 px-4">Signalement</th>
                  <th className="py-3 px-4">Citoyen</th>
                  <th className="py-3 px-4">Motif</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-sm">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-light-surface-variant/60">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('ALL_REPORTS', { idSignalement: c.idSignalement })
                        }
                        className="font-mono-stat text-xs font-bold text-primary-blue hover:underline cursor-pointer"
                      >
                        {c.signalementReference || `#${c.idSignalement}`}
                      </button>
                      <div className="text-xs text-primary-navy font-bold">
                        {c.signalementTitre}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs">{c.citoyenNom || `Citoyen #${c.idCitoyen}`}</td>
                    <td className="py-3 px-4 text-xs max-w-xs">{c.motif}</td>
                    <td className="py-3 px-4">
                      <ContestationStatusBadge statut={c.statutContestation} />
                    </td>
                    <td className="py-3 px-4 text-xs text-light-on-surface-variant whitespace-nowrap">
                      {formatDateFr(c.dateCreation)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {c.statutContestation === 'EN_ATTENTE' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(c);
                            setDecisionText('');
                            setError(null);
                          }}
                          className="ct-btn-primary"
                        >
                          Statuer
                        </button>
                      ) : (
                        <span className="text-xs text-light-outline">
                          {c.decisionAdmin || 'Traitée'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-primary-navy/50 flex items-center justify-center p-4"
        >
          <div className="ct-card w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3">
              <h3 className="font-display text-lg font-bold text-primary-navy">
                Décision sur la contestation #{selected.id}
              </h3>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-light-outline hover:text-primary-navy"
              >
                <MaterialIcon name="close" size={20} />
              </button>
            </div>

            <div className="p-3.5 rounded-lg bg-light-surface-variant border border-border-subtle text-xs space-y-1">
              <div className="font-mono-stat font-bold text-primary-blue">
                {selected.signalementReference} — {selected.signalementTitre}
              </div>
              <p className="text-sm text-primary-navy font-bold">{selected.motif}</p>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-status-rejected-bg border border-status-rejected-border text-status-rejected text-xs font-bold">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-primary-navy mb-1">
                Justification administrative *
              </label>
              <textarea
                rows={3}
                value={decisionText}
                onChange={(e) => setDecisionText(e.target.value)}
                placeholder="Motif de l'acceptation ou du rejet..."
                className="ct-input"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="ct-btn-secondary"
              >
                Fermer
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDecision('REJETEE')}
                className="ct-btn-danger"
              >
                Rejeter la contestation
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleDecision('ACCEPTEE')}
                className="ct-btn-teal"
              >
                Accepter & réouvrir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
