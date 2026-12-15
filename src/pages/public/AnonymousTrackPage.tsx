import React, { useState } from 'react';
import { api } from '../../api';
import {
  MaterialIcon,
  PriorityBadge,
  StatusBadge,
  formatDateFr,
} from '../../components/ui/CivicPrimitives';
import { TYPE_PROBLEME_LABELS } from '../../constants';
import type { NavParams, RouteId } from '../../routes';
import type { SignalementDetail, Utilisateur, ZoneGeographique } from '../../types';

interface AnonymousTrackPageProps {
  currentUser: Utilisateur | null;
  zones: ZoneGeographique[];
  initialReference?: string;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
  onLinked?: () => void;
}

export function AnonymousTrackPage({
  currentUser,
  zones,
  initialReference = '',
  onNavigate,
  onLinked,
}: AnonymousTrackPageProps) {
  const [reference, setReference] = useState(initialReference);
  const [codeSuivi, setCodeSuivi] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [linking, setLinking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkSuccess, setLinkSuccess] = useState<string | null>(null);
  const [result, setResult] = useState<SignalementDetail | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLinkSuccess(null);
    const ref = reference.trim().toUpperCase();
    const code = codeSuivi.trim();
    if (!ref || !code) {
      setError('Veuillez saisir la référence du signalement et le code de suivi secret.');
      return;
    }
    setLoading(true);
    try {
      const detail = await api.trackAnonymous(ref, code, zones);
      setResult(detail);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Référence ou code de suivi invalide.');
    } finally {
      setLoading(false);
    }
  };

  const handleLinkToAccount = async () => {
    if (!result) return;
    setError(null);
    setLinking(true);
    try {
      const linked = await api.linkAnonymous(
        reference.trim().toUpperCase(),
        codeSuivi.trim(),
        zones
      );
      setResult(linked);
      setLinkSuccess('Signalement rattaché à votre compte citoyen avec succès.');
      onLinked?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Impossible de rattacher ce signalement.'
      );
    } finally {
      setLinking(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="ct-card p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-light-primary-container text-primary-blue flex items-center justify-center shrink-0">
            <MaterialIcon name="policy" size={24} />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-primary-navy">
              Suivi anonyme de signalement
            </h1>
            <p className="text-sm text-light-on-surface-variant mt-1">
              Consultez l&apos;avancement d&apos;un signalement déposé sans compte grâce à sa
              référence et à son code secret unique.
            </p>
          </div>
        </div>

        <form onSubmit={handleTrack} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="track-ref" className="block text-sm font-bold text-primary-navy mb-1.5">
              Référence du signalement *
            </label>
            <input
              id="track-ref"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Ex: CT-2026-0003"
              className="ct-input font-mono-stat uppercase"
              required
            />
          </div>

          <div>
            <label htmlFor="track-code" className="block text-sm font-bold text-primary-navy mb-1.5">
              Code de suivi secret *
            </label>
            <div className="relative">
              <input
                id="track-code"
                type={showCode ? 'text' : 'password'}
                value={codeSuivi}
                onChange={(e) => setCodeSuivi(e.target.value)}
                placeholder="Code remis à la création"
                className="ct-input pr-10 font-mono-stat"
                required
              />
              <button
                type="button"
                onClick={() => setShowCode((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-light-outline hover:text-primary-navy p-1 cursor-pointer"
                aria-label="Afficher ou masquer le code"
              >
                <MaterialIcon name={showCode ? 'visibility_off' : 'visibility'} size={18} />
              </button>
            </div>
          </div>

          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-xs text-light-on-surface-variant flex items-center gap-2">
              <MaterialIcon name="tips_and_updates" size={16} className="text-secondary-teal" />
              <span>
                Exemple de test : <strong className="font-mono-stat">CT-2026-0003</strong> /{' '}
                <strong className="font-mono-stat">ANON5TEST2CODE3VALID</strong>
              </span>
            </div>
            <button type="submit" disabled={loading} className="ct-btn-primary">
              <MaterialIcon name={loading ? 'sync' : 'search'} size={18} />
              <span>{loading ? 'Recherche...' : 'Consulter le suivi'}</span>
            </button>
          </div>
        </form>

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-status-rejected-bg border border-status-rejected-border text-status-rejected text-sm flex items-start gap-2.5"
          >
            <MaterialIcon name="error" size={18} className="mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {linkSuccess && (
          <div className="p-3.5 rounded-lg bg-status-resolved-bg border border-status-resolved-border text-status-resolved text-sm flex items-center gap-2.5">
            <MaterialIcon name="check_circle" size={18} />
            <span>{linkSuccess}</span>
          </div>
        )}
      </div>

      {result && (
        <div className="ct-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-border-subtle">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono-stat text-sm font-bold text-primary-blue">
                  {result.reference}
                </span>
                <StatusBadge statut={result.statut} />
                <PriorityBadge priorite={result.priorite || result.prioriteSuggeree} />
              </div>
              <h2 className="font-display text-xl font-bold text-primary-navy">
                {result.titre}
              </h2>
              <p className="text-xs text-light-on-surface-variant">
                {TYPE_PROBLEME_LABELS[result.typeProbleme]} • {result.zoneNom} • Créé le{' '}
                {formatDateFr(result.dateCreation, true)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {currentUser?.role === 'CITOYEN' && result.creeAnonymement && !result.idCitoyenLie && (
                <button
                  type="button"
                  onClick={handleLinkToAccount}
                  disabled={linking}
                  className="ct-btn-teal"
                >
                  <MaterialIcon name="link" size={18} />
                  <span>{linking ? 'Rattachement...' : 'Rattacher à mon compte'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    currentUser?.role === 'CITOYEN' ? 'CITIZEN_REPORT_DETAIL' : 'PUBLIC_REPORT_DETAIL',
                    { idSignalement: result.id }
                  )
                }
                className="ct-btn-secondary"
              >
                <MaterialIcon name="open_in_new" size={16} />
                <span>Dossier complet</span>
              </button>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-light-on-surface-variant mb-1.5">
              Description
            </h3>
            <p className="text-sm text-light-on-surface leading-relaxed">{result.description}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle">
              <div className="text-[11px] font-bold uppercase text-light-on-surface-variant">
                Service affecté
              </div>
              <div className="text-sm font-bold text-primary-navy mt-0.5">
                {result.serviceAffecteNom || 'Non encore affecté'}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle">
              <div className="text-[11px] font-bold uppercase text-light-on-surface-variant">
                Localisation
              </div>
              <div className="text-sm font-bold text-primary-navy mt-0.5 truncate">
                {result.adresse || `${result.latitude.toFixed(4)}, ${result.longitude.toFixed(4)}`}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle">
              <div className="text-[11px] font-bold uppercase text-light-on-surface-variant">
                Dernière mise à jour
              </div>
              <div className="text-sm font-bold text-primary-navy mt-0.5">
                {formatDateFr(result.dateModification, true)}
              </div>
            </div>
          </div>

          {result.historiqueStatuts.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-light-on-surface-variant">
                Historique des statuts
              </h3>
              <ol className="space-y-2.5">
                {result.historiqueStatuts.map((h) => (
                  <li
                    key={h.id}
                    className="p-3 rounded-lg border border-border-subtle bg-light-surface flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <StatusBadge statut={h.nouveauStatut} />
                      {h.commentaire && (
                        <p className="text-xs text-light-on-surface-variant mt-1">
                          {h.commentaire}
                        </p>
                      )}
                    </div>
                    <span className="text-xs text-light-on-surface-variant">
                      {formatDateFr(h.dateModification, true)}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
