import React, { useMemo, useState } from 'react';
import { api } from '../../api';
import {
  EmptyState,
  MaterialIcon,
  PriorityBadge,
  StatCard,
  StatusBadge,
  formatDateFr,
} from '../../components/ui/CivicPrimitives';
import {
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
} from '../../constants';
import type { NavParams, RouteId } from '../../routes';
import type {
  Notification,
  SignalementSummary,
  StatutSignalement,
  TypeProbleme,
  Utilisateur,
  ZoneGeographique,
} from '../../types';

interface CitizenDashboardProps {
  currentUser: Utilisateur;
  mySignalements: SignalementSummary[];
  notifications: Notification[];
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}

export function CitizenDashboardPage({
  currentUser,
  mySignalements,
  notifications,
  onNavigate,
}: CitizenDashboardProps) {
  const stats = useMemo(() => {
    const total = mySignalements.length;
    const resolus = mySignalements.filter((s) => s.statut === 'RESOLU').length;
    const enCours = mySignalements.filter(
      (s) =>
        s.statut !== 'RESOLU' && s.statut !== 'REJETE' && s.statut !== 'DOUBLON'
    ).length;
    return { total, resolus, enCours };
  }, [mySignalements]);

  const recentReports = useMemo(
    () =>
      [...mySignalements]
        .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation))
        .slice(0, 5),
    [mySignalements]
  );

  const recentNotifs = useMemo(
    () =>
      [...notifications]
        .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation))
        .slice(0, 4),
    [notifications]
  );

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="ct-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-primary-navy">
            Bonjour, {currentUser.prenom} {currentUser.nom}
          </h2>
          <p className="text-sm text-light-on-surface-variant mt-1">
            Suivez l&apos;avancement de vos signalements urbains et contribuez à la propreté de
            votre ville.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('CREATE_REPORT_WIZARD')}
            className="ct-btn-primary"
          >
            <MaterialIcon name="add_circle" size={18} />
            <span>Nouveau signalement</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('ANONYMOUS_TRACK')}
            className="ct-btn-secondary"
          >
            <MaterialIcon name="link" size={18} />
            <span>Rattacher un suivi anonyme</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total signalements"
          value={stats.total}
          icon="assignment"
          tone="blue"
        />
        <StatCard
          label="En cours de traitement"
          value={stats.enCours}
          icon="pending_actions"
          tone="amber"
        />
        <StatCard
          label="Résolus"
          value={stats.resolus}
          icon="check_circle"
          tone="green"
        />
        <StatCard
          label="Points civiques"
          value={currentUser.points ?? 0}
          icon="workspace_premium"
          tone="teal"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Reports */}
        <section className="lg:col-span-8 ct-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-primary-navy">
              Vos signalements récents
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('MY_REPORTS')}
              className="text-xs font-bold text-primary-blue hover:underline cursor-pointer"
            >
              Voir tout ({mySignalements.length})
            </button>
          </div>
          {recentReports.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-light-on-surface-variant">
                Vous n&apos;avez encore soumis aucun signalement avec ce compte.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('CREATE_REPORT_WIZARD')}
                className="ct-btn-primary"
              >
                Déposer un premier signalement
              </button>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle">
              {recentReports.map((s) => (
                <div
                  key={s.id}
                  onClick={() =>
                    onNavigate('CITIZEN_REPORT_DETAIL', { idSignalement: s.id })
                  }
                  className="p-4 hover:bg-light-surface-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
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

        {/* Notifications preview */}
        <aside className="lg:col-span-4 ct-card overflow-hidden">
          <div className="px-5 py-4 border-b border-border-subtle flex items-center justify-between">
            <h3 className="font-display text-lg font-semibold text-primary-navy">
              Activité récente
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('NOTIFICATIONS')}
              className="text-xs font-bold text-primary-blue hover:underline cursor-pointer"
            >
              Centre
            </button>
          </div>
          {recentNotifs.length === 0 ? (
            <p className="p-5 text-sm text-light-on-surface-variant">
              Aucune notification récente.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle">
              {recentNotifs.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onNavigate('NOTIFICATIONS')}
                  className="w-full text-left p-4 hover:bg-light-surface-variant space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-primary-navy truncate">{n.titre}</span>
                    {!n.dateLecture && (
                      <span className="w-2 h-2 rounded-full bg-primary-blue shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-light-on-surface-variant line-clamp-2">{n.contenu}</p>
                  <p className="text-[11px] text-light-outline">
                    {formatDateFr(n.dateCreation, true)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

interface MyReportsPageProps {
  mySignalements: SignalementSummary[];
  zones: ZoneGeographique[];
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
  onRefresh: () => Promise<void>;
}

export function MyReportsPage({
  mySignalements,
  zones,
  onNavigate,
  onRefresh,
}: MyReportsPageProps) {
  const [search, setSearch] = useState('');
  const [statutFilter, setStatutFilter] = useState<'ALL' | StatutSignalement>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TypeProbleme>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Anonymous link widget
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkRef, setLinkRef] = useState('');
  const [linkCode, setLinkCode] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkFeedback, setLinkFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mySignalements
      .filter((s) => {
        if (statutFilter !== 'ALL' && s.statut !== statutFilter) return false;
        if (typeFilter !== 'ALL' && s.typeProbleme !== typeFilter) return false;
        if (q) {
          const hay = `${s.reference} ${s.titre} ${s.adresse || ''} ${s.zoneNom || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.dateCreation.localeCompare(a.dateCreation));
  }, [mySignalements, search, statutFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkFeedback(null);
    if (!linkRef.trim() || !linkCode.trim()) {
      setLinkFeedback({ type: 'err', text: 'Saisissez la référence et le code secret.' });
      return;
    }
    setLinkBusy(true);
    try {
      await api.linkAnonymous(linkRef.trim().toUpperCase(), linkCode.trim(), zones);
      setLinkRef('');
      setLinkCode('');
      setLinkFeedback({ type: 'ok', text: 'Signalement rattaché à votre compte !' });
      await onRefresh();
    } catch (err) {
      setLinkFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Échec du rattachement.',
      });
    } finally {
      setLinkBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">Mes signalements</h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Consultez l&apos;historique complet de vos dossiers et suivez leur résolution.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setLinkOpen((v) => !v)}
            className="ct-btn-secondary"
          >
            <MaterialIcon name="link" size={18} />
            <span>Rattacher un dossier anonyme</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('CREATE_REPORT_WIZARD')}
            className="ct-btn-primary"
          >
            <MaterialIcon name="add_circle" size={18} />
            <span>Signaler un problème</span>
          </button>
        </div>
      </div>

      {linkOpen && (
        <form onSubmit={handleLinkSubmit} className="ct-card p-5 space-y-3 border-l-4 border-l-secondary-teal">
          <h3 className="font-display text-base font-bold text-primary-navy">
            Rattacher un signalement anonyme à votre compte
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={linkRef}
              onChange={(e) => setLinkRef(e.target.value)}
              placeholder="Référence (ex: CT-2026-0003)"
              className="ct-input font-mono-stat uppercase"
            />
            <input
              type="password"
              value={linkCode}
              onChange={(e) => setLinkCode(e.target.value)}
              placeholder="Code de suivi secret"
              className="ct-input font-mono-stat"
            />
            <button type="submit" disabled={linkBusy} className="ct-btn-teal">
              <MaterialIcon name="link" size={18} />
              <span>{linkBusy ? 'Rattachement...' : 'Rattacher'}</span>
            </button>
          </div>
          {linkFeedback && (
            <p
              className={`text-xs font-bold ${
                linkFeedback.type === 'ok' ? 'text-status-resolved' : 'text-status-rejected'
              }`}
            >
              {linkFeedback.text}
            </p>
          )}
        </form>
      )}

      <div className="ct-card p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Rechercher par référence, titre, adresse..."
          className="ct-input"
        />
        <select
          value={statutFilter}
          onChange={(e) => {
            setStatutFilter(e.target.value as 'ALL' | StatutSignalement);
            setPage(1);
          }}
          className="ct-input"
          aria-label="Statut"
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
          onChange={(e) => {
            setTypeFilter(e.target.value as 'ALL' | TypeProbleme);
            setPage(1);
          }}
          className="ct-input"
          aria-label="Catégorie"
        >
          <option value="ALL">Toutes les catégories</option>
          {(Object.keys(TYPE_PROBLEME_LABELS) as TypeProbleme[]).map((t) => (
            <option key={t} value={t}>
              {TYPE_PROBLEME_LABELS[t]}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="assignment"
          title="Aucun signalement trouvé"
          description="Aucun dossier ne correspond à vos filtres actuels."
          actionLabel="Créer un signalement"
          onAction={() => onNavigate('CREATE_REPORT_WIZARD')}
        />
      ) : (
        <div className="ct-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-light-surface-variant border-b border-border-subtle text-xs font-bold uppercase text-light-on-surface-variant">
                  <th className="py-3 px-4">Référence</th>
                  <th className="py-3 px-4">Titre & Zone</th>
                  <th className="py-3 px-4">Catégorie</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4">Priorité</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-sm">
                {paged.map((s) => (
                  <tr key={s.id} className="hover:bg-light-surface-variant/60">
                    <td className="py-3 px-4 font-mono-stat text-xs font-bold text-primary-blue whitespace-nowrap">
                      {s.reference}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-primary-navy">{s.titre}</div>
                      <div className="text-xs text-light-on-surface-variant">{s.zoneNom}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-light-on-surface-variant">
                      {TYPE_PROBLEME_LABELS[s.typeProbleme]}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge statut={s.statut} short />
                    </td>
                    <td className="py-3 px-4">
                      <PriorityBadge priorite={s.priorite || s.prioriteSuggeree} />
                    </td>
                    <td className="py-3 px-4 text-xs text-light-on-surface-variant whitespace-nowrap">
                      {formatDateFr(s.dateCreation)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('CITIZEN_REPORT_DETAIL', { idSignalement: s.id })
                        }
                        className="ct-btn-secondary"
                      >
                        Détails
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-border-subtle flex items-center justify-between text-xs text-light-on-surface-variant">
              <span>
                Page {page} sur {totalPages} ({filtered.length} résultats)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="ct-btn-secondary"
                >
                  Précédent
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="ct-btn-secondary"
                >
                  Suivant
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
