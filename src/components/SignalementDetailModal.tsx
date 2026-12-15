import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Clock,
  MessageSquare,
  Play,
  ShieldCheck,
  ThumbsUp,
  Upload,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { api } from '../api';
import {
  PRIORITE_COLORS,
  PRIORITE_LABELS,
  QUESTIONNAIRE_DEFINITION,
  STATUT_INTERVENTION_COLORS,
  STATUT_INTERVENTION_LABELS,
  STATUT_SIGNALEMENT_COLORS,
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
} from '../constants';
import type {
  Priorite,
  Service,
  SignalementDetail,
  SignalementSummary,
  Utilisateur,
  ZoneGeographique,
} from '../types';

function toJavaLocalDateTime(input: string): string {
  if (!input) return input;
  return input.length === 16 ? `${input}:00` : input;
}

interface SignalementDetailModalProps {
  detail: SignalementDetail;
  currentUser: Utilisateur | null;
  services: Service[];
  zones: ZoneGeographique[];
  allSignalements: SignalementSummary[];
  onClose: () => void;
  onUpdated: (updated: SignalementDetail) => void;
}

export function SignalementDetailModal({
  detail,
  currentUser,
  services,
  zones,
  allSignalements,
  onClose,
  onUpdated,
}: SignalementDetailModalProps) {
  const [commentText, setCommentText] = useState('');
  const [contestationMotif, setContestationMotif] = useState('');
  const [showContestForm, setShowContestForm] = useState(false);
  const [pieceJointeUrls, setPieceJointeUrls] = useState<Record<number, string>>({});

  // Admin states
  const [adminPriority, setAdminPriority] = useState<Priorite>(
    detail.priorite ?? detail.prioriteSuggeree
  );
  const [adminComment, setAdminComment] = useState('');
  const [rejectMotif, setRejectMotif] = useState('');
  const [duplicateTargetId, setDuplicateTargetId] = useState<number>(
    allSignalements.find(
      (s) => s.id !== detail.id && s.statut !== 'DOUBLON' && s.statut !== 'REJETE'
    )?.id ?? 0
  );
  const eligibleServices = services.filter(
    (srv) =>
      srv.actif &&
      (srv.competences ?? []).includes(detail.typeProbleme) &&
      (srv.zoneIds ?? []).includes(detail.idZone)
  );
  const [selectedServiceId, setSelectedServiceId] = useState<number>(
    eligibleServices[0]?.id ?? 0
  );

  // Agent intervention states
  const [newEquipe, setNewEquipe] = useState('Équipe Intervention Mobile');
  const [newDateProg, setNewDateProg] = useState(
    new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 16)
  );
  const [newDuree, setNewDuree] = useState(120);
  const [newObs, setNewObs] = useState('');

  const [completeDesc, setCompleteDesc] = useState('');
  const [completeObs, setCompleteObs] = useState('');
  const [completePhotos, setCompletePhotos] = useState<
    { nomFichier: string; contentType: string; dataUrl: string }[]
  >([]);
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [cancelMotif, setCancelMotif] = useState('');
  const [cancelPartialWork, setCancelPartialWork] = useState('');
  const [postponingId, setPostponingId] = useState<number | null>(null);
  const [postponeDate, setPostponeDate] = useState(
    new Date(Date.now() + 48 * 3600 * 1000).toISOString().slice(0, 16)
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const missing = detail.piecesJointes.filter(
      (pj) => !pj.dataUrl && !pieceJointeUrls[pj.id]
    );
    if (missing.length === 0) return;

    Promise.all(
      missing.map(async (pj) => {
        try {
          const content = await api.getPieceJointeContent(pj.id);
          return [pj.id, content.dataUrl] as const;
        } catch {
          return null;
        }
      })
    ).then((results) => {
      if (!active) return;
      const updates: Record<number, string> = {};
      for (const item of results) {
        if (item) updates[item[0]] = item[1];
      }
      if (Object.keys(updates).length > 0) {
        setPieceJointeUrls((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      active = false;
    };
  }, [detail.piecesJointes, pieceJointeUrls]);

  const refreshDetail = async () => {
    const fresh = await api.getSignalementDetail(detail.id, zones);
    onUpdated(fresh);
  };

  const runAction = async (fn: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
      await refreshDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action impossible');
    } finally {
      setBusy(false);
    }
  };

  const handleCitizenPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        runAction(async () => {
          await api.uploadPieceJointe({
            idSignalement: detail.id,
            categoriePieceJointe: 'AVANT_INTERVENTION',
            nomFichier: file.name,
            contentType: file.type || 'image/jpeg',
            base64Data: reader.result as string,
            description: 'Photo actualisée ajoutée par le citoyen',
          });
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCompletePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 3);
    for (const file of files) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCompletePhotos((prev) => [
            ...prev,
            {
              nomFichier: file.name,
              contentType: file.type || 'image/jpeg',
              dataUrl: reader.result as string,
            },
          ]);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCommentSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    runAction(async () => {
      await api.addComment(detail.id, commentText);
      setCommentText('');
    });
  };

  const isAssignedAgent =
    currentUser?.role === 'AGENT' &&
    currentUser.idService != null &&
    detail.serviceAffecteId === currentUser.idService;

  const isAdmin = currentUser?.role === 'ADMINISTRATEUR';
  const isCitizen = currentUser?.role === 'CITOYEN';
  const isOwnerCitizen = isCitizen && currentUser?.id === detail.idCitoyenLie;

  const hasTermineeIntervention = detail.interventions.some(
    (i) => i.statut === 'TERMINEE'
  );
  const hasActiveIntervention = detail.interventions.some((i) =>
    ['PLANIFIEE', 'REPORTEE', 'EN_COURS'].includes(i.statut)
  );
  const canAdminResolve =
    isAdmin &&
    detail.statut !== 'RESOLU' &&
    hasTermineeIntervention &&
    !hasActiveIntervention;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 my-6 overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-800">
                {detail.reference}
              </span>
              <span
                className={`text-xs font-medium px-2.5 py-0.5 rounded-md border ${STATUT_SIGNALEMENT_COLORS[detail.statut]}`}
              >
                {STATUT_SIGNALEMENT_LABELS[detail.statut]}
              </span>
              {detail.priorite ? (
                <span
                  className={`text-xs font-medium px-2.5 py-0.5 rounded-md border ${PRIORITE_COLORS[detail.priorite]}`}
                >
                  Priorité : {PRIORITE_LABELS[detail.priorite]}
                </span>
              ) : (
                <span
                  className={`text-xs font-medium px-2.5 py-0.5 rounded-md border ${PRIORITE_COLORS[detail.prioriteSuggeree]}`}
                >
                  Suggérée : {PRIORITE_LABELS[detail.prioriteSuggeree]}
                </span>
              )}
              {detail.creeAnonymement && (
                <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                  Déclaration anonyme
                </span>
              )}
            </div>
            <h2 className="text-lg font-semibold text-slate-900">{detail.titre}</h2>
            <div className="text-xs text-slate-500 flex flex-wrap gap-x-4 gap-y-1">
              <span>{TYPE_PROBLEME_LABELS[detail.typeProbleme]}</span>
              <span>Zone : {detail.zoneNom}</span>
              {detail.adresse && <span>Adresse : {detail.adresse}</span>}
              {detail.serviceAffecteNom && (
                <span className="text-indigo-700 font-medium">
                  Service : {detail.serviceAffecteNom}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Description & Questionnaire */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Description du problème
                </h3>
                <p className="text-sm text-slate-800 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  {detail.description}
                </p>
              </div>

              {/* Citizen interactions bar */}
              <div className="flex flex-wrap items-center gap-2">
                {isCitizen &&
                  detail.statut !== 'EN_ATTENTE_VALIDATION' &&
                  detail.statut !== 'REJETE' &&
                  detail.statut !== 'DOUBLON' &&
                  detail.statut !== 'RESOLU' && (
                    <button
                      type="button"
                      disabled={busy || Boolean(detail.userHasConfirmed)}
                      onClick={() =>
                        runAction(async () => {
                          await api.confirmSignalement(detail.id);
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        detail.userHasConfirmed
                          ? 'bg-sky-600 text-white border-sky-600 cursor-default'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      {detail.userHasConfirmed ? 'Persistance confirmée' : 'Confirmer la persistance'} (
                      {detail.confirmationsCount ?? 0})
                    </button>
                  )}

                {(isOwnerCitizen || isAdmin) && (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Ajouter une photo actualisée
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCitizenPhoto}
                      className="hidden"
                    />
                  </label>
                )}

                {isOwnerCitizen &&
                  detail.statut === 'RESOLU' &&
                  !detail.userHasPendingContestation && (
                    <button
                      type="button"
                      onClick={() => setShowContestForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100"
                    >
                      <AlertCircle className="w-3.5 h-3.5" />
                      Contester la résolution
                    </button>
                  )}
              </div>

              {showContestForm && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                  <div className="text-xs font-semibold text-rose-900">
                    Contester la résolution du signalement (UC19)
                  </div>
                  <textarea
                    rows={2}
                    value={contestationMotif}
                    onChange={(e) => setContestationMotif(e.target.value)}
                    placeholder="Expliquez pourquoi le problème persiste..."
                    className="w-full rounded-lg border border-rose-300 px-3 py-2 text-xs bg-white"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowContestForm(false)}
                      className="px-3 py-1 rounded text-xs text-slate-600"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      disabled={busy || !contestationMotif.trim()}
                      onClick={() =>
                        runAction(async () => {
                          await api.createContestation(detail.id, contestationMotif);
                          setContestationMotif('');
                          setShowContestForm(false);
                        })
                      }
                      className="px-3 py-1 rounded-lg bg-rose-700 text-white text-xs font-medium hover:bg-rose-800 disabled:opacity-50"
                    >
                      Envoyer la contestation
                    </button>
                  </div>
                </div>
              )}

              {/* Pièces jointes */}
              {detail.piecesJointes.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Pièces jointes ({detail.piecesJointes.length})
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {detail.piecesJointes.map((pj) => {
                      const imgSrc = pj.dataUrl ?? pieceJointeUrls[pj.id];
                      return (
                        <div
                          key={pj.id}
                          className="rounded-lg border border-slate-200 overflow-hidden bg-slate-50"
                        >
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={pj.nomFichier}
                              className="w-full h-24 object-cover"
                            />
                          ) : (
                            <div className="w-full h-24 flex items-center justify-center text-[11px] text-slate-400 bg-slate-100">
                              Chargement…
                            </div>
                          )}
                          <div className="p-1.5 text-[10px] text-slate-600 truncate">
                            {pj.categoriePieceJointe}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Réponses au questionnaire */}
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Questionnaire de sévérité
              </h3>
              <div className="space-y-2">
                {detail.reponsesQuestionnaire.map((r) => {
                  const q = QUESTIONNAIRE_DEFINITION.find((d) => d.code === r.codeQuestion);
                  const opt = q?.options.find((o) => o.value === r.valeurReponse);
                  return (
                    <div key={r.codeQuestion} className="text-xs">
                      <div className="text-slate-500">{q?.label ?? r.codeQuestion}</div>
                      <div className="font-medium text-slate-900">
                        {opt?.label ?? r.valeurReponse}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="pt-2 border-t border-slate-200 text-xs flex justify-between text-slate-600">
                <span>Confirmations citoyennes</span>
                <span className="font-semibold text-slate-900">
                  {detail.confirmationsCount ?? 0}
                </span>
              </div>
            </div>
          </div>

          {/* === ESPACE ADMINISTRATEUR CENTRAL === */}
          {isAdmin && (
            <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-indigo-950">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                Actions Administrateur Central
              </div>

              {detail.statut === 'EN_ATTENTE_VALIDATION' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Valider */}
                  <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                    <div className="text-xs font-semibold text-slate-800">
                      Valider & fixer priorité (UC23/24)
                    </div>
                    <select
                      value={adminPriority}
                      onChange={(e) => setAdminPriority(e.target.value as Priorite)}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs bg-white"
                    >
                      {Object.entries(PRIORITE_LABELS).map(([k, l]) => (
                        <option key={k} value={k}>
                          {l}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Commentaire (optionnel)"
                      value={adminComment}
                      onChange={(e) => setAdminComment(e.target.value)}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(async () => {
                          await api.validateSignalement(detail.id, adminPriority, adminComment);
                        })
                      }
                      className="w-full py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                    >
                      Valider le signalement
                    </button>
                  </div>

                  {/* Rejeter */}
                  <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                    <div className="text-xs font-semibold text-slate-800">Rejeter (UC25)</div>
                    <textarea
                      rows={2}
                      placeholder="Motif du rejet *"
                      value={rejectMotif}
                      onChange={(e) => setRejectMotif(e.target.value)}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy || !rejectMotif.trim()}
                      onClick={() =>
                        runAction(async () => {
                          await api.rejectSignalement(detail.id, rejectMotif);
                        })
                      }
                      className="w-full py-1.5 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-700 disabled:opacity-50"
                    >
                      Rejeter
                    </button>
                  </div>

                  {/* Doublon */}
                  <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                    <div className="text-xs font-semibold text-slate-800">
                      Déclarer doublon (UC26)
                    </div>
                    <select
                      value={duplicateTargetId}
                      onChange={(e) => setDuplicateTargetId(Number(e.target.value))}
                      className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs bg-white"
                    >
                      {allSignalements
                        .filter(
                          (s) =>
                            s.id !== detail.id &&
                            s.statut !== 'DOUBLON' &&
                            s.statut !== 'REJETE'
                        )
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.reference} — {s.titre.slice(0, 28)}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy || !duplicateTargetId}
                      onClick={() =>
                        runAction(async () => {
                          await api.markDuplicate(detail.id, duplicateTargetId);
                        })
                      }
                      className="w-full py-1.5 rounded-lg bg-slate-700 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50"
                    >
                      Marquer doublon
                    </button>
                  </div>
                </div>
              )}

              {(detail.statut === 'VALIDE' ||
                detail.statut === 'AFFECTE_AU_SERVICE_COMPETENT') && (
                <div className="p-3 rounded-lg bg-white border border-slate-200 flex flex-wrap items-center gap-3">
                  <div className="text-xs font-semibold text-slate-800">
                    {detail.statut === 'VALIDE'
                      ? 'Affecter à un service compétent (UC27) :'
                      : 'Transférer vers un autre service compétent :'}
                  </div>
                  {eligibleServices.length > 0 ? (
                    <>
                      <select
                        value={selectedServiceId}
                        onChange={(e) => setSelectedServiceId(Number(e.target.value))}
                        className="rounded border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                      >
                        {eligibleServices.map((srv) => (
                          <option key={srv.id} value={srv.id}>
                            {srv.nom}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={busy || !selectedServiceId}
                        onClick={() =>
                          runAction(async () => {
                            await api.assignService(detail.id, selectedServiceId);
                          })
                        }
                        className="px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                      >
                        Affecter le service
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-amber-700">
                      Aucun service actif ne couvre à la fois ce type de problème et cette zone.
                    </span>
                  )}
                </div>
              )}

              {canAdminResolve && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-emerald-900">
                    <strong>Intervention terminée disponible pour examen (UC47 / UC48).</strong>{' '}
                    Seul l’administrateur central peut décider de marquer ce signalement RÉSOLU.
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(async () => {
                        await api.resolveSignalement(detail.id);
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Décider la résolution (RESOLU)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* === INTERVENTIONS & ESPACE AGENT === */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-slate-600" />
                Interventions techniques ({detail.interventions.length})
              </h3>
            </div>

            {isAssignedAgent && detail.statut !== 'RESOLU' && (
              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-3">
                <div className="text-xs font-semibold text-amber-950">
                  Programmer une nouvelle intervention (UC35)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={newEquipe}
                    onChange={(e) => setNewEquipe(e.target.value)}
                    placeholder="Nom de l’équipe"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                  />
                  <input
                    type="datetime-local"
                    value={newDateProg}
                    onChange={(e) => setNewDateProg(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                  />
                  <input
                    type="number"
                    min={15}
                    value={newDuree}
                    onChange={(e) => setNewDuree(Number(e.target.value))}
                    placeholder="Durée (min)"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(async () => {
                        await api.scheduleIntervention(detail.id, {
                          dateProgrammation: toJavaLocalDateTime(newDateProg),
                          dureeEstimee: newDuree,
                          nomEquipe: newEquipe,
                          observation: newObs,
                        });
                      })
                    }
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-medium hover:bg-amber-700"
                  >
                    Programmer
                  </button>
                </div>
                <input
                  type="text"
                  value={newObs}
                  onChange={(e) => setNewObs(e.target.value)}
                  placeholder="Observation initiale (optionnel)"
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                />
              </div>
            )}

            {detail.interventions.length === 0 ? (
              <p className="text-xs text-slate-500">Aucune intervention enregistrée pour ce dossier.</p>
            ) : (
              <div className="space-y-2.5">
                {detail.interventions.map((interv) => (
                  <div
                    key={interv.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          #{interv.id} — {interv.nomEquipe}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded border ${STATUT_INTERVENTION_COLORS[interv.statut]}`}
                        >
                          {STATUT_INTERVENTION_LABELS[interv.statut]}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        Programmée : {new Date(interv.dateProgrammation).toLocaleString('fr-FR')} (
                        {interv.dureeEstimee} min)
                      </div>
                    </div>

                    {interv.descriptionTravaux && (
                      <div className="text-xs text-slate-700 bg-slate-50 p-2 rounded border border-slate-100">
                        <strong>Travaux :</strong> {interv.descriptionTravaux}
                      </div>
                    )}
                    {interv.observation && (
                      <div className="text-xs text-slate-600">
                        <strong>Observation :</strong> {interv.observation}
                      </div>
                    )}
                    {interv.motifAnnulation && (
                      <div className="text-xs text-rose-700">
                        <strong>Motif d’annulation :</strong> {interv.motifAnnulation}
                      </div>
                    )}

                    {isAssignedAgent && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {(interv.statut === 'PLANIFIEE' || interv.statut === 'REPORTEE') && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                runAction(async () => {
                                  await api.interventionAction(detail.id, interv.id, 'DEMARRER');
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-orange-600 text-white text-xs font-medium hover:bg-orange-700"
                            >
                              <Play className="w-3 h-3" />
                              Démarrer
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPostponingId(postponingId === interv.id ? null : interv.id)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-slate-700 text-xs hover:bg-slate-50"
                            >
                              <CalendarClock className="w-3 h-3" />
                              Reporter
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCancellingId(cancellingId === interv.id ? null : interv.id)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-300 text-rose-700 text-xs hover:bg-rose-50"
                            >
                              <XCircle className="w-3 h-3" />
                              Annuler
                            </button>
                          </>
                        )}

                        {interv.statut === 'EN_COURS' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setCompletingId(completingId === interv.id ? null : interv.id)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Terminer l’intervention
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCancellingId(cancellingId === interv.id ? null : interv.id)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-rose-300 text-rose-700 text-xs hover:bg-rose-50"
                            >
                              <XCircle className="w-3 h-3" />
                              Annuler
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {postponingId === interv.id && (
                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap gap-2 items-center">
                        <input
                          type="datetime-local"
                          value={postponeDate}
                          onChange={(e) => setPostponeDate(e.target.value)}
                          className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(async () => {
                              await api.interventionAction(detail.id, interv.id, 'REPORTER', {
                                nouvelleDate: toJavaLocalDateTime(postponeDate),
                              });
                              setPostponingId(null);
                            })
                          }
                          className="px-3 py-1 rounded bg-amber-600 text-white text-xs font-medium"
                        >
                          Confirmer le report
                        </button>
                      </div>
                    )}

                    {cancellingId === interv.id && (
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 space-y-2">
                        <input
                          type="text"
                          value={cancelMotif}
                          onChange={(e) => setCancelMotif(e.target.value)}
                          placeholder="Motif d’annulation *"
                          className="w-full rounded border border-rose-300 px-2 py-1 text-xs bg-white"
                        />
                        {interv.dateDebut && (
                          <input
                            type="text"
                            value={cancelPartialWork}
                            onChange={(e) => setCancelPartialWork(e.target.value)}
                            placeholder="Travaux partiels réalisés (obligatoire car déjà démarrée)"
                            className="w-full rounded border border-rose-300 px-2 py-1 text-xs bg-white"
                          />
                        )}
                        <button
                          type="button"
                          disabled={busy || !cancelMotif.trim()}
                          onClick={() =>
                            runAction(async () => {
                              await api.interventionAction(detail.id, interv.id, 'ANNULER', {
                                motif: cancelMotif,
                                travauxPartiels: cancelPartialWork || undefined,
                              });
                              setCancellingId(null);
                              setCancelMotif('');
                              setCancelPartialWork('');
                            })
                          }
                          className="px-3 py-1 rounded bg-rose-700 text-white text-xs font-medium disabled:opacity-50"
                        >
                          Confirmer l’annulation
                        </button>
                      </div>
                    )}

                    {completingId === interv.id && (
                      <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 space-y-2">
                        <div className="text-xs font-semibold text-emerald-900">
                          Clôturer l’intervention (UC39 / UC40)
                        </div>
                        <textarea
                          rows={2}
                          value={completeDesc}
                          onChange={(e) => setCompleteDesc(e.target.value)}
                          placeholder="Description des travaux réalisés (obligatoire) *"
                          className="w-full rounded border border-emerald-300 px-2.5 py-1.5 text-xs bg-white"
                        />
                        <input
                          type="text"
                          value={completeObs}
                          onChange={(e) => setCompleteObs(e.target.value)}
                          placeholder="Observation (optionnelle)"
                          className="w-full rounded border border-emerald-300 px-2.5 py-1.5 text-xs bg-white"
                        />
                        <label className="inline-flex items-center gap-1.5 text-xs text-emerald-900 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          Photos après intervention ({completePhotos.length})
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleCompletePhoto}
                            className="hidden"
                          />
                        </label>
                        <div>
                          <button
                            type="button"
                            disabled={busy || !completeDesc.trim()}
                            onClick={() =>
                              runAction(async () => {
                                await api.interventionAction(detail.id, interv.id, 'TERMINER', {
                                  descriptionTravaux: completeDesc,
                                  observation: completeObs,
                                });
                                for (const p of completePhotos) {
                                  await api.uploadPieceJointe({
                                    idSignalement: detail.id,
                                    idIntervention: interv.id,
                                    categoriePieceJointe: 'APRES_INTERVENTION',
                                    nomFichier: p.nomFichier,
                                    contentType: p.contentType,
                                    base64Data: p.dataUrl,
                                    description: 'Photo après intervention',
                                  });
                                }
                                setCompletingId(null);
                                setCompleteDesc('');
                                setCompleteObs('');
                                setCompletePhotos([]);
                              })
                            }
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 disabled:opacity-50"
                          >
                            Enregistrer travaux et terminer
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Historique des statuts & Commentaires */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-200">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-500" />
                Historique des statuts
              </h3>
              <div className="space-y-2">
                {detail.historiqueStatuts.map((h) => (
                  <div
                    key={h.id}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-800">
                        {STATUT_SIGNALEMENT_LABELS[h.nouveauStatut]}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {new Date(h.dateModification).toLocaleString('fr-FR')}
                      </span>
                    </div>
                    <div className="text-slate-600">
                      Par : {h.acteurNom ?? (h.idUtilisateur ? `Utilisateur #${h.idUtilisateur}` : 'Système')}
                    </div>
                    {h.commentaire && <div className="text-slate-500 italic">{h.commentaire}</div>}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-slate-500" />
                Commentaires ({detail.commentaires.length})
              </h3>
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {detail.commentaires.length === 0 ? (
                  <p className="text-xs text-slate-500">Aucun commentaire pour le moment.</p>
                ) : (
                  detail.commentaires.map((c) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                    >
                      <div className="flex justify-between text-slate-500">
                        <span className="font-semibold text-slate-800">
                          {c.auteurNom} ({c.roleAuteur ?? c.auteurRole ?? 'UTILISATEUR'})
                        </span>
                        <span>{new Date(c.dateCreation).toLocaleDateString('fr-FR')}</span>
                      </div>
                      <p className="text-slate-700">{c.contenu}</p>
                    </div>
                  ))
                )}
              </div>
              {currentUser && (
                <form onSubmit={handleCommentSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Ajouter un commentaire…"
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy || !commentText.trim()}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-50"
                  >
                    Publier
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
