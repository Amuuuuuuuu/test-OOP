import React from 'react';
import {
  PRIORITE_COLORS,
  PRIORITE_LABELS,
  STATUT_CONTESTATION_META,
  STATUT_INTERVENTION_META,
  STATUT_SIGNALEMENT_META,
} from '../../constants';
import type {
  Priorite,
  StatutContestation,
  StatutIntervention,
  StatutSignalement,
} from '../../types';

export function MaterialIcon({
  name,
  className = '',
  size = 20,
}: {
  name: string;
  className?: string;
  size?: number;
}) {
  return (
    <span
      className={`material-symbols-outlined shrink-0 ${className}`}
      style={{ fontSize: `${size}px` }}
      aria-hidden="true"
    >
      {name}
    </span>
  );
}

export function StatusBadge({
  statut,
  short = false,
}: {
  statut: StatutSignalement;
  short?: boolean;
}) {
  const meta = STATUT_SIGNALEMENT_META[statut];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${meta.badgeClass}`}
    >
      <MaterialIcon name={meta.icon} size={14} />
      <span>{short ? meta.shortLabel : meta.label}</span>
    </span>
  );
}

export function InterventionStatusBadge({ statut }: { statut: StatutIntervention }) {
  const meta = STATUT_INTERVENTION_META[statut];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${meta.badgeClass}`}
    >
      <MaterialIcon name={meta.icon} size={14} />
      <span>{meta.label}</span>
    </span>
  );
}

export function ContestationStatusBadge({ statut }: { statut: StatutContestation }) {
  const meta = STATUT_CONTESTATION_META[statut];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${meta.badgeClass}`}
    >
      <MaterialIcon name={meta.icon} size={14} />
      <span>{meta.label}</span>
    </span>
  );
}

export function PriorityBadge({ priorite }: { priorite: Priorite | null | undefined }) {
  if (!priorite) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-light-surface-variant text-light-outline border border-border-default">
        Non définie
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold whitespace-nowrap ${PRIORITE_COLORS[priorite]}`}
    >
      {PRIORITE_LABELS[priorite]}
    </span>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  icon,
  tone = 'blue',
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: string;
  tone?: 'blue' | 'amber' | 'green' | 'red' | 'teal' | 'indigo';
}) {
  const toneClasses: Record<typeof tone, string> = {
    blue: 'bg-light-primary-container text-primary-blue',
    amber: 'bg-status-in-progress-bg text-status-in-progress',
    green: 'bg-status-resolved-bg text-status-resolved',
    red: 'bg-status-rejected-bg text-status-rejected',
    teal: 'bg-teal-soft text-teal-dark',
    indigo: 'bg-status-new-bg text-status-new',
  };

  return (
    <div className="ct-card p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-bold text-light-on-surface-variant uppercase tracking-wide">
          {label}
        </p>
        <p className="font-mono-stat text-[28px] leading-[36px] font-bold text-primary-navy mt-1">
          {value}
        </p>
        {sublabel && (
          <p className="text-xs text-light-on-surface-variant mt-1 truncate">{sublabel}</p>
        )}
      </div>
      <div
        className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${toneClasses[tone]}`}
      >
        <MaterialIcon name={icon} size={22} />
      </div>
    </div>
  );
}

export function EmptyState({
  icon = 'inbox',
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: string;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="ct-card p-10 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-12 h-12 rounded-full bg-light-primary-container text-primary-blue flex items-center justify-center">
        <MaterialIcon name={icon} size={24} />
      </div>
      <h3 className="font-display text-lg font-semibold text-primary-navy">{title}</h3>
      <p className="text-sm text-light-on-surface-variant max-w-md">{description}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="ct-btn-secondary mt-2">
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function formatDateFr(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const datePart = d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  if (!withTime) return datePart;
  const timePart = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} • ${timePart}`;
}
