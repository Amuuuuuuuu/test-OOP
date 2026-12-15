import React, { useMemo, useState } from 'react';
import { api } from '../../api';
import {
  EmptyState,
  MaterialIcon,
  StatCard,
  formatDateFr,
} from '../../components/ui/CivicPrimitives';
import { TYPE_NOTIFICATION_META } from '../../constants';
import type { NavParams, RouteId } from '../../routes';
import type { Notification, TypeNotification, Utilisateur } from '../../types';

interface NotificationsPageProps {
  currentUser: Utilisateur;
  notifications: Notification[];
  onRefresh: () => Promise<void>;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}

export function NotificationsPage({
  currentUser,
  notifications,
  onRefresh,
  onNavigate,
}: NotificationsPageProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TypeNotification>('ALL');
  const [sortOrder, setSortOrder] = useState<'DESC' | 'ASC'>('DESC');
  const [busyId, setBusyId] = useState<number | 'ALL' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.dateLecture).length,
    [notifications]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = notifications.filter((n) => {
      const nType = n.typeNotification || n.type;
      if (statusFilter === 'UNREAD' && n.dateLecture) return false;
      if (statusFilter === 'READ' && !n.dateLecture) return false;
      if (typeFilter !== 'ALL' && nType !== typeFilter) return false;
      if (q) {
        const match =
          n.titre.toLowerCase().includes(q) || n.contenu.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const diff = new Date(b.dateCreation).getTime() - new Date(a.dateCreation).getTime();
      return sortOrder === 'DESC' ? diff : -diff;
    });
  }, [notifications, search, statusFilter, typeFilter, sortOrder]);

  const handleMarkRead = async (n: Notification) => {
    if (n.dateLecture) return;
    setError(null);
    setBusyId(n.id);
    try {
      await api.markNotificationRead(n.id);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAll = async () => {
    setError(null);
    setBusyId('ALL');
    try {
      await api.markAllNotificationsRead();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du marquage.');
    } finally {
      setBusyId(null);
    }
  };

  const openLinkedTarget = async (n: Notification) => {
    if (!n.dateLecture) {
      try {
        await api.markNotificationRead(n.id);
        await onRefresh();
      } catch {
        // non-blocking
      }
    }
    if (n.idIntervention && currentUser.role === 'AGENT') {
      onNavigate('INTERVENTION_DETAIL', { idIntervention: n.idIntervention });
      return;
    }
    if (n.idSignalement) {
      if (currentUser.role === 'CITOYEN') {
        onNavigate('CITIZEN_REPORT_DETAIL', { idSignalement: n.idSignalement });
      } else if (currentUser.role === 'ADMINISTRATEUR') {
        onNavigate('ALL_REPORTS', { idSignalement: n.idSignalement });
      } else {
        onNavigate('PUBLIC_REPORT_DETAIL', { idSignalement: n.idSignalement });
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">
            Centre de notifications
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Suivez les validations, affectations, interventions et contestations en temps réel.
          </p>
        </div>
        <button
          type="button"
          disabled={unreadCount === 0 || busyId === 'ALL'}
          onClick={handleMarkAll}
          className="ct-btn-secondary"
        >
          <MaterialIcon name="done_all" size={18} />
          <span>{busyId === 'ALL' ? 'Traitement...' : 'Tout marquer comme lu'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="Total notifications"
          value={notifications.length}
          icon="notifications"
          tone="blue"
        />
        <StatCard
          label="Non lues"
          value={unreadCount}
          icon="mark_email_unread"
          tone="amber"
        />
        <StatCard
          label="Lues"
          value={notifications.length - unreadCount}
          icon="mark_email_read"
          tone="green"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-status-rejected-bg border border-status-rejected-border text-status-rejected text-sm flex items-center gap-2"
        >
          <MaterialIcon name="error" size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="ct-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-light-outline pointer-events-none">
            <MaterialIcon name="search" size={18} />
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher..."
            className="ct-input pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'UNREAD' | 'READ')}
          className="ct-input"
          aria-label="Filtrer par lecture"
        >
          <option value="ALL">Toutes</option>
          <option value="UNREAD">Non lues uniquement</option>
          <option value="READ">Déjà lues</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | TypeNotification)}
          className="ct-input"
          aria-label="Filtrer par type"
        >
          <option value="ALL">Tous les types</option>
          {(Object.keys(TYPE_NOTIFICATION_META) as TypeNotification[]).map((t) => (
            <option key={t} value={t}>
              {TYPE_NOTIFICATION_META[t].label}
            </option>
          ))}
        </select>
        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value as 'DESC' | 'ASC')}
          className="ct-input"
          aria-label="Trier par date"
        >
          <option value="DESC">Plus récentes d&apos;abord</option>
          <option value="ASC">Plus anciennes d&apos;abord</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon="notifications_off"
          title="Aucune notification"
          description="Aucune notification ne correspond à vos critères actuels."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((n) => {
            const nType = (n.typeNotification || n.type || 'CHANGEMENT_STATUT') as TypeNotification;
            const meta = TYPE_NOTIFICATION_META[nType] || {
              label: nType,
              icon: 'notifications',
            };
            const unread = !n.dateLecture;
            return (
              <div
                key={n.id}
                className={`ct-card p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  unread ? 'border-l-4 border-l-primary-blue bg-light-primary-container/20' : ''
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                      unread
                        ? 'bg-primary-blue text-white'
                        : 'bg-light-surface-variant text-light-on-surface-variant'
                    }`}
                  >
                    <MaterialIcon name={meta.icon} size={20} />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-light-surface-variant border border-border-subtle text-primary-navy">
                        {meta.label}
                      </span>
                      {unread && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-light-primary-container text-primary-blue">
                          Non lue
                        </span>
                      )}
                      <span className="text-xs text-light-on-surface-variant">
                        {formatDateFr(n.dateCreation, true)}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-primary-navy">{n.titre}</h2>
                    <p className="text-sm text-light-on-surface-variant">{n.contenu}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.idSignalement && (
                    <button
                      type="button"
                      onClick={() => openLinkedTarget(n)}
                      className="ct-btn-secondary"
                    >
                      <MaterialIcon name="open_in_new" size={16} />
                      <span>Voir le dossier</span>
                    </button>
                  )}
                  {unread && (
                    <button
                      type="button"
                      disabled={busyId === n.id}
                      onClick={() => handleMarkRead(n)}
                      className="ct-btn-primary"
                    >
                      <MaterialIcon name="check" size={16} />
                      <span>{busyId === n.id ? '...' : 'Marquer lu'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
