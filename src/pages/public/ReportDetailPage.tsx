import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../api';
import { LeafletMap } from '../../components/LeafletMap';
import {
  InterventionStatusBadge,
  MaterialIcon,
  PriorityBadge,
  StatusBadge,
  ContestationStatusBadge,
  formatDateFr,
} from '../../components/ui/CivicPrimitives';
import { QUESTIONNAIRE_DEFINITION, TYPE_PROBLEME_LABELS } from '../../constants';
import type { NavParams, RouteId } from '../../routes';
import type {
  SignalementDetail,
  Utilisateur,
  ZoneGeographique,
} from '../../types';

interface ReportDetailPageProps {
  idSignalement: number | undefined;
  currentUser: Utilisateur | null;
  zones: ZoneGeographique[];
  backRoute: RouteId;
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
  onDataChanged?: () => Promise<void>;
}

export function ReportDetailPage({
  idSignalement,
  currentUser,
  zones,
  backRoute,
  onNavigate,
  onDataChanged,
}: ReportDetailPageProps) {
  const [detail, setDetail] = useState<SignalementDetail | null>(null);
  const [photoUrls, setPhotoUrls] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const [commentText, setCommentText] = useState('');
  const [contestationMotif, setContestationMotif] = useState('');
  const [showContestForm, setShowContestForm] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!idSignalement) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await api.getSignalementDetail(idSignalement, zones);
      setDetail(data);
      const urlMap: Record<number, string> = {};
      await Promise.all(
        (data.piecesJointes || []).map(async (pj) => {
          try {
            const c = await api.getPieceJointeContent(pj.id);
            if (c.dataUrl) urlMap[pj.id] = c.dataUrl;
          } catch {
            // ignore broken attachment
          }
        })
      );
      setPhotoUrls(urlMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de charger ce dossier.');
    } finally {
      setLoading(false);
    }
  }, [idSignalement, zones]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleConfirm = async () => {
    if (!detail) return;
    setBusy(true);
    setActionMessage(null);
    setError(null);
    try {
      await api.confirmSignalement(detail.id, 'Problème toujours constaté sur place.');
      setActionMessage('Confirmation enregistrée (+1). Merci pour votre contribution.');
      await loadDetail();
      await onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de confirmer ce signalement.');
    } finally {
      setBusy(false);
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || !commentText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await api.addComment(detail.id, commentText.trim());
      setCommentText('');
      setActionMessage('Commentaire ajouté.');
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’ajout du commentaire.');
    } finally {
      setBusy(false);
    }
  };

  const handleContestation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || contestationMotif.trim().length < 8) {
      setError('Veuillez motiver votre contestation (au moins 8 caractères).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.createContestation(detail.id, contestationMotif.trim());
      setContestationMotif('');
      setShowContestForm(false);
      setActionMessage('Contestation transmise à l’administration pour réexamen.');
      await loadDetail();
      await onDataChanged?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de soumettre la contestation.');
    } finally {
      setBusy(false);
    }
  };

  const handleExtraPhoto = async (files: FileList | null) => {
    if (!detail || !files?.length) return;
    const file = files[0];
    setBusy(true);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Lecture impossible'));
        reader.readAsDataURL(file);
      });
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      await api.uploadPieceJointe({
        idSignalement: detail.id,
        categoriePieceJointe: 'AVANT_INTERVENTION',
        nomFichier: file.name,
        contentType: file.type,
        base64Data,
        description: 'Complément citoyen',
      });
      setActionMessage('Photographie ajoutée au dossier.');
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du téléversement.');
    } finally {
      setBusy(false);
    }
  };

  const isPublicMode = !currentUser;
  const containerClass = isPublicMode
    ? 'max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6'
    : 'space-y-6';

  if (!idSignalement) {
    return (
      <div className={containerClass}>
        <div className="ct-card p-8 text-center space-y-3">
          <p className="font-display text-lg font-bold text-primary-navy">
            Aucun signalement sélectionné
          </p>
          <button type="button" onClick={() => onNavigate(backRoute)} className="ct-btn-secondary">
            Retour
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className={containerClass}>
        <div className="ct-card p-10 text-center text-sm text-light-on-surface-variant">
          Chargement du dossier...
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className={containerClass}>
        <div className="ct-card p-8 text-center space-y-3">
          <p className="text-sm font-bold text-status-rejected">
            {error || 'Dossier introuvable.'}
          </p>
          <button type="button" onClick={() => onNavigate(backRoute)} className="ct-btn-secondary">
            Retour
          </button>
        </div>
      </div>
    );
  }

  const isCitizen = currentUser?.role === 'CITOYEN';
  const isOwner = isCitizen && detail.idCitoyenLie === currentUser?.id;
  const canConfirm =
    isCitizen &&
    !isOwner &&
    !detail.userHasConfirmed &&
    detail.statut !== 'RESOLU' &&
    detail.statut !== 'REJETE' &&
    detail.statut !== 'DOUBLON';
  const canContest =
    isOwner && detail.statut === 'RESOLU' && !detail.userHasPendingContestation;

  return (
    <div className={containerClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => onNavigate(backRoute)} className="ct-btn-secondary">
          <MaterialIcon name="arrow_back" size={16} />
          <span>Retour</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {canConfirm && (
            <button type="button" disabled={busy} onClick={handleConfirm} className="ct-btn-teal">
              <MaterialIcon name="thumb_up" size={16} />
              <span>Confirmer toujours présent ({detail.confirmationsCount || 0})</span>
            </button>
          )}
          {canContest && (
            <button
              type="button"
              onClick={() => setShowContestForm((v) => !v)}
              className="ct-btn-danger"
            >
              <MaterialIcon name="gavel" size={16} />
              <span>Contester la résolution</span>
            </button>
          )}
        </div>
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

      {actionMessage && (
        <div className="p-3.5 rounded-lg bg-status-resolved-bg border border-status-resolved-border text-status-resolved text-sm flex items-center gap-2">
          <MaterialIcon name="check_circle" size={18} />
          <span>{actionMessage}</span>
        </div>
      )}

      {showContestForm && canContest && (
        <form onSubmit={handleContestation} className="ct-card p-5 space-y-3 border-l-4 border-l-status-rejected">
          <h3 className="font-display text-base font-bold text-primary-navy">
            Déposer une contestation de résolution
          </h3>
          <p className="text-xs text-light-on-surface-variant">
            Expliquez pourquoi le problème ne vous semble pas résolu sur le terrain. Un
            administrateur réexaminera le dossier.
          </p>
          <textarea
            rows={3}
            value={contestationMotif}
            onChange={(e) => setContestationMotif(e.target.value)}
            placeholder="Motif précis de votre contestation..."
            className="ct-input"
            required
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowContestForm(false)}
              className="ct-btn-secondary"
            >
              Annuler
            </button>
            <button type="submit" disabled={busy} className="ct-btn-danger">
              <span>Envoyer la contestation</span>
            </button>
          </div>
        </form>
      )}

      {/* Main Header Card */}
      <div className="ct-card p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-stat text-sm font-bold text-primary-blue">
            {detail.reference}
          </span>
          <StatusBadge statut={detail.statut} />
          <PriorityBadge priorite={detail.priorite || detail.prioriteSuggeree} />
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-light-surface-variant border border-border-subtle text-primary-navy">
            {TYPE_PROBLEME_LABELS[detail.typeProbleme]}
          </span>
        </div>

        <h1 className="font-display text-2xl font-bold text-primary-navy">{detail.titre}</h1>
        <p className="text-sm text-light-on-surface leading-relaxed">{detail.description}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle">
            <div className="text-[11px] font-bold uppercase text-light-on-surface-variant">Zone</div>
            <div className="text-sm font-bold text-primary-navy mt-0.5">{detail.zoneNom}</div>
          </div>
          <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle">
            <div className="text-[11px] font-bold uppercase text-light-on-surface-variant">
              Service affecté
            </div>
            <div className="text-sm font-bold text-primary-navy mt-0.5">
              {detail.serviceAffecteNom || 'Non affecté'}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle">
            <div className="text-[11px] font-bold uppercase text-light-on-surface-variant">
              Confirmations citoyennes
            </div>
            <div className="font-mono-stat text-sm font-bold text-primary-navy mt-0.5">
              {detail.confirmationsCount || 0}
            </div>
          </div>
          <div className="p-3 rounded-lg bg-light-surface-variant border border-border-subtle">
            <div className="text-[11px] font-bold uppercase text-light-on-surface-variant">
              Créé le
            </div>
            <div className="text-sm font-bold text-primary-navy mt-0.5">
              {formatDateFr(detail.dateCreation, true)}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          {/* Attachments */}
          <div className="ct-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-primary-navy">
                Pièces jointes ({detail.piecesJointes.length})
              </h2>
              {isOwner && (
                <label className="ct-btn-secondary cursor-pointer">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => handleExtraPhoto(e.target.files)}
                    className="hidden"
                  />
                  <MaterialIcon name="add_a_photo" size={16} />
                  <span>Ajouter une photo</span>
                </label>
              )}
            </div>
            {detail.piecesJointes.length === 0 ? (
              <p className="text-sm text-light-on-surface-variant">
                Aucune photographie associée à ce dossier.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {detail.piecesJointes.map((pj) => (
                  <div key={pj.id} className="rounded-lg border border-border-subtle overflow-hidden bg-light-surface-variant">
                    {photoUrls[pj.id] ? (
                      <img
                        src={photoUrls[pj.id]}
                        alt={pj.nomFichier}
                        className="w-full h-44 object-cover"
                      />
                    ) : (
                      <div className="h-44 flex items-center justify-center text-light-outline">
                        <MaterialIcon name="image" size={28} />
                      </div>
                    )}
                    <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-primary-navy truncate">{pj.nomFichier}</span>
                      <span className="px-2 py-0.5 rounded bg-surface border border-border-subtle text-[11px] font-bold">
                        {pj.categoriePieceJointe === 'APRES_INTERVENTION' ? 'Après' : 'Avant'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interventions */}
          {detail.interventions.length > 0 && (
            <div className="ct-card p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold text-primary-navy">
                Interventions associées ({detail.interventions.length})
              </h2>
              <div className="space-y-3">
                {detail.interventions.map((itv) => (
                  <div
                    key={itv.id}
                    className="p-4 rounded-lg border border-border-subtle bg-light-surface-variant space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-primary-navy">{itv.nomEquipe}</span>
                      <InterventionStatusBadge statut={itv.statut} />
                    </div>
                    <p className="text-xs text-light-on-surface-variant">
                      Programmée : {formatDateFr(itv.dateProgrammation, true)} • Durée estimée :{' '}
                      {itv.dureeEstimee} min
                    </p>
                    {itv.descriptionTravaux && (
                      <p className="text-xs text-light-on-surface pt-1">{itv.descriptionTravaux}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Contestations */}
          {detail.contestations.length > 0 && (
            <div className="ct-card p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold text-primary-navy">
                Contestations ({detail.contestations.length})
              </h2>
              <div className="space-y-3">
                {detail.contestations.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-lg border border-border-subtle bg-light-surface-variant space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-light-on-surface-variant">
                        Déposée le {formatDateFr(c.dateCreation, true)}
                      </span>
                      <ContestationStatusBadge statut={c.statutContestation} />
                    </div>
                    <p className="text-sm text-primary-navy font-bold">{c.motif}</p>
                    {c.decisionAdmin && (
                      <p className="text-xs text-light-on-surface-variant">
                        Décision : {c.decisionAdmin}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Comments */}
          <div className="ct-card p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-primary-navy">
              Commentaires ({detail.commentaires.length})
            </h2>

            {detail.commentaires.length === 0 ? (
              <p className="text-sm text-light-on-surface-variant">
                Aucun commentaire pour le moment.
              </p>
            ) : (
              <div className="space-y-3">
                {detail.commentaires.map((c) => (
                  <div
                    key={c.id}
                    className="p-3.5 rounded-lg border border-border-subtle bg-light-surface-variant"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-primary-navy">
                        {c.auteurNom} ({c.roleAuteur || c.auteurRole || 'Citoyen'})
                      </span>
                      <span className="text-light-outline">{formatDateFr(c.dateCreation, true)}</span>
                    </div>
                    <p className="text-sm text-light-on-surface mt-1">{c.contenu}</p>
                  </div>
                ))}
              </div>
            )}

            {currentUser ? (
              <form onSubmit={handleComment} className="space-y-2 pt-2 border-t border-border-subtle">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Ajouter une précision ou un commentaire..."
                  className="ct-input"
                  required
                />
                <div className="flex justify-end">
                  <button type="submit" disabled={busy} className="ct-btn-primary">
                    <MaterialIcon name="send" size={16} />
                    <span>Publier le commentaire</span>
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-light-on-surface-variant pt-2 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => onNavigate('LOGIN')}
                  className="font-bold text-primary-blue hover:underline cursor-pointer"
                >
                  Connectez-vous
                </button>{' '}
                pour ajouter un commentaire ou confirmer ce signalement.
              </p>
            )}
          </div>
        </div>

        {/* Right column: Map, Questionnaire, Timeline */}
        <div className="lg:col-span-5 space-y-6">
          <div className="ct-card p-5 space-y-3">
            <h2 className="font-display text-lg font-semibold text-primary-navy">Localisation</h2>
            <LeafletMap
              signalements={[detail]}
              selectedId={detail.id}
              pickerPosition={{ lat: detail.latitude, lng: detail.longitude }}
              heightClass="h-[240px]"
            />
            <p className="text-xs text-light-on-surface-variant">
              {detail.adresse || 'Adresse non renseignée'} •{' '}
              <span className="font-mono-stat">
                {detail.latitude.toFixed(5)}, {detail.longitude.toFixed(5)}
              </span>
            </p>
          </div>

          {detail.reponsesQuestionnaire.length > 0 && (
            <div className="ct-card p-5 space-y-3">
              <h2 className="font-display text-lg font-semibold text-primary-navy">
                Évaluation de gravité
              </h2>
              <div className="space-y-2">
                {detail.reponsesQuestionnaire.map((r) => {
                  const q = QUESTIONNAIRE_DEFINITION.find((item) => item.code === r.codeQuestion);
                  const opt = q?.options.find((o) => o.value === r.valeurReponse);
                  return (
                    <div
                      key={r.codeQuestion}
                      className="p-2.5 rounded-lg bg-light-surface-variant border border-border-subtle text-xs"
                    >
                      <div className="text-light-on-surface-variant">{q?.label || r.codeQuestion}</div>
                      <div className="font-bold text-primary-navy mt-0.5">
                        {opt?.label || r.valeurReponse}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="ct-card p-5 space-y-3">
            <h2 className="font-display text-lg font-semibold text-primary-navy">
              Historique du dossier
            </h2>
            {detail.historiqueStatuts.length === 0 ? (
              <p className="text-xs text-light-on-surface-variant">Aucun événement enregistré.</p>
            ) : (
              <ol className="space-y-3">
                {detail.historiqueStatuts.map((h) => (
                  <li
                    key={h.id}
                    className="p-3 rounded-lg border border-border-subtle bg-light-surface-variant space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge statut={h.nouveauStatut} short />
                      <span className="text-[11px] text-light-outline">
                        {formatDateFr(h.dateModification, true)}
                      </span>
                    </div>
                    {h.commentaire && (
                      <p className="text-xs text-light-on-surface">{h.commentaire}</p>
                    )}
                    {h.acteurNom && (
                      <p className="text-[11px] text-light-on-surface-variant">Par {h.acteurNom}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
