import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  MapPin,
  Search,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { api, type GeoLocationSuggestion } from '../api';
import {
  PRIORITE_COLORS,
  PRIORITE_LABELS,
  QUESTIONNAIRE_DEFINITION,
  TYPE_PROBLEME_LABELS,
} from '../constants';
import type {
  Priorite,
  SignalementSummary,
  TypeProbleme,
  Utilisateur,
  ZoneGeographique,
} from '../types';
import { LeafletMap } from './LeafletMap';

function generateUuidV4(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// 100-bit entropy, 20 Base32 chars (RFC 4648 alphabet without ambiguous 0/1/8/9)
function generateSecureTrackingCode(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 20; i++) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

interface CreateSignalementModalProps {
  currentUser: Utilisateur | null;
  zones: ZoneGeographique[];
  onClose: () => void;
  onCreated: (created: SignalementSummary) => void;
}

export function CreateSignalementModal({
  currentUser,
  zones,
  onClose,
  onCreated,
}: CreateSignalementModalProps) {
  // Preserved across retries for strict idempotency (Control Flow V12)
  const [idOperation] = useState<string>(() => generateUuidV4());
  const [clientCodeSuivi] = useState<string>(() => generateSecureTrackingCode());

  const [creeAnonymement, setCreeAnonymement] = useState<boolean>(
    !currentUser || currentUser.role !== 'CITOYEN'
  );
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [typeProbleme, setTypeProbleme] = useState<TypeProbleme>('NID_DE_POULE');
  const [adresse, setAdresse] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: 36.8065,
    lng: 10.1815,
  });
  const [selectedZoneId, setSelectedZoneId] = useState<number>(zones[0]?.id ?? 1);
  const [answers, setAnswers] = useState<Record<string, string>>({
    Q_CIRCULATION: 'RALENTISSEMENT',
    Q_DANGER_IMMEDIAT: 'MODERE',
    Q_PROXIMITE_ETABLISSEMENT: 'AXE_PASSANT',
    Q_ETENDUE: 'MOYENNE',
  });
  const [photos, setPhotos] = useState<
    { nomFichier: string; contentType: string; dataUrl: string }[]
  >([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [createdResult, setCreatedResult] = useState<SignalementSummary | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [geoQuery, setGeoQuery] = useState('');
  const [geoSuggestions, setGeoSuggestions] = useState<GeoLocationSuggestion[]>([]);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const lastAutoAddressRef = useRef<string>('');

  useEffect(() => {
    if (zones.length > 0 && !zones.some((z) => z.id === selectedZoneId)) {
      setSelectedZoneId(zones[0].id);
    }
  }, [zones, selectedZoneId]);

  useEffect(() => {
    const clean = geoQuery.trim();
    if (clean.length < 3) {
      setGeoSuggestions([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.geoAutocomplete(clean, coords.lat, coords.lng, 5);
        setGeoSuggestions(res.suggestions ?? []);
        if (res.fallbackUsed && res.message) {
          setGeoNotice(res.message);
        } else {
          setGeoNotice(null);
        }
      } catch {
        setGeoSuggestions([]);
      }
    }, 320);
    return () => window.clearTimeout(timer);
  }, [geoQuery, coords.lat, coords.lng]);

  const applyGeoSuggestion = (item: GeoLocationSuggestion) => {
    setCoords({ lat: Number(item.latitude.toFixed(6)), lng: Number(item.longitude.toFixed(6)) });
    if (item.formatted) {
      setAdresse(item.formatted);
      lastAutoAddressRef.current = item.formatted;
      setGeoQuery(item.formatted);
    }
    if (item.suggestedZoneId && zones.some((z) => z.id === item.suggestedZoneId)) {
      setSelectedZoneId(item.suggestedZoneId);
    }
    setGeoSuggestions([]);
    setGeoNotice(null);
  };

  const handleGeoSearch = async () => {
    const clean = geoQuery.trim();
    if (clean.length < 2) return;
    setGeoLoading(true);
    setGeoNotice(null);
    try {
      const res = await api.geoGeocode(clean, 5);
      const list = res.suggestions ?? [];
      if (list.length > 0) {
        applyGeoSuggestion(list[0]);
      } else {
        setGeoNotice(res.message || 'Aucun résultat trouvé — cliquez sur la carte ou saisissez l’adresse manuellement.');
      }
    } catch {
      setGeoNotice('Géocodage indisponible — saisie manuelle conservée.');
    } finally {
      setGeoLoading(false);
    }
  };

  const handleMapPickLocation = async (lat: number, lng: number) => {
    setCoords({ lat, lng });
    try {
      const res = await api.geoReverse(lat, lng);
      const best = res.suggestions?.[0];
      if (best) {
        if ((!adresse.trim() || adresse === lastAutoAddressRef.current) && best.formatted) {
          setAdresse(best.formatted);
          lastAutoAddressRef.current = best.formatted;
        }
        if (best.suggestedZoneId && zones.some((z) => z.id === best.suggestedZoneId)) {
          setSelectedZoneId(best.suggestedZoneId);
        }
        setGeoNotice(null);
      } else if (res.fallbackUsed && res.message) {
        setGeoNotice(res.message);
      }
    } catch {
      // Fallback: keep coordinates and manual address entry
    }
  };

  const previewPriority: Priorite = useMemo(() => {
    let total = 0;
    for (const q of QUESTIONNAIRE_DEFINITION) {
      const val = answers[q.code];
      const opt = q.options.find((o) => o.value === val);
      if (opt) total += opt.score;
    }
    if (total >= 10) return 'CRITIQUE';
    if (total >= 7) return 'ELEVEE';
    if (total >= 4) return 'MOYENNE';
    return 'FAIBLE';
  }, [answers]);

  const handlePhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 4 - photos.length);
    for (const file of files) {
      if (!file.type.startsWith('image/')) continue;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotos((prev) => [
            ...prev.slice(0, 3),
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setUploadWarning(null);
    setSubmitting(true);
    try {
      const created = await api.createSignalement({
        idOperation,
        titre,
        description,
        typeProbleme,
        latitude: coords.lat,
        longitude: coords.lng,
        adresse,
        idZone: selectedZoneId,
        creeAnonymement,
        codeSuivi: creeAnonymement ? clientCodeSuivi : undefined,
        reponsesQuestionnaire: QUESTIONNAIRE_DEFINITION.map((q) => ({
          codeQuestion: q.code,
          valeurReponse: answers[q.code],
        })),
      });

      const failedPhotos: string[] = [];
      for (const p of photos) {
        try {
          await api.uploadPieceJointe({
            idSignalement: created.id,
            categoriePieceJointe: 'AVANT_INTERVENTION',
            nomFichier: p.nomFichier,
            contentType: p.contentType,
            base64Data: p.dataUrl,
            description: 'Photo initiale du signalement',
            codeSuivi: created.creeAnonymement ? clientCodeSuivi : undefined,
          });
        } catch {
          failedPhotos.push(p.nomFichier);
        }
      }

      if (failedPhotos.length > 0) {
        setUploadWarning(
          `Signalement créé (${created.reference}), mais l’envoi de ${failedPhotos.length} photo(s) a échoué : ${failedPhotos.join(', ')}.`
        );
      }

      setCreatedResult(created);
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création');
    } finally {
      setSubmitting(false);
    }
  };

  const copyTrackingCredentials = async () => {
    if (!createdResult) return;
    const text = `Référence : ${createdResult.reference}\nCode de suivi : ${clientCodeSuivi}`;
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 my-8 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Nouveau signalement urbain
            </h2>
            <p className="text-xs text-slate-500">
              Clé d’idempotence : <span className="font-mono">{idOperation.slice(0, 13)}…</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {createdResult ? (
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-semibold text-emerald-900">
                  Signalement enregistré : {createdResult.reference}
                </h3>
                <p className="text-sm text-emerald-800">
                  Statut initial : <strong>En attente de validation</strong> par l’administrateur
                  central. Priorité suggérée par le questionnaire :{' '}
                  <strong>{PRIORITE_LABELS[createdResult.prioriteSuggeree]}</strong>.
                </p>
              </div>
            </div>

            {uploadWarning && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{uploadWarning}</span>
              </div>
            )}

            {createdResult.creeAnonymement && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-3">
                <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
                  <ShieldAlert className="w-5 h-5 text-amber-700" />
                  Conservez votre code de suivi anonyme (affiché une seule fois)
                </div>
                <p className="text-xs text-amber-800">
                  Conformément à l’architecture CiviTrack, seule l’empreinte SHA-256 de ce code est
                  stockée côté serveur. En cas de perte, il ne pourra pas être restitué.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-3 rounded-lg border border-amber-200">
                  <div>
                    <span className="text-xs text-slate-500 block">Référence</span>
                    <span className="font-mono font-bold text-slate-900">
                      {createdResult.reference}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Code de suivi (Base32)</span>
                    <span className="font-mono font-bold text-slate-900 break-all">
                      {clientCodeSuivi}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={copyTrackingCredentials}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-900 text-white text-xs font-medium hover:bg-amber-800"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedCode ? 'Copié dans le presse-papiers' : 'Copier référence et code'}
                </button>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
              >
                Fermer
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
            {error && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            {/* Mode anonyme / authentifié */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-slate-900">Mode de déclaration</div>
                <div className="text-xs text-slate-500">
                  {currentUser?.role === 'CITOYEN'
                    ? `Connecté en tant que ${currentUser.prenom} ${currentUser.nom}`
                    : 'Déclaration anonyme avec code secret SHA-256 (100 bits)'}
                </div>
              </div>
              {currentUser?.role === 'CITOYEN' && (
                <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={creeAnonymement}
                    onChange={(e) => setCreeAnonymement(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Déclarer anonymement
                </label>
              )}
            </div>

            {/* Informations de base */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Titre du signalement *
                </label>
                <input
                  type="text"
                  required
                  minLength={5}
                  value={titre}
                  onChange={(e) => setTitre(e.target.value)}
                  placeholder="Ex. Nid de poule dangereux devant l’école"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Type de problème *
                </label>
                <select
                  value={typeProbleme}
                  onChange={(e) => setTypeProbleme(e.target.value as TypeProbleme)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {Object.entries(TYPE_PROBLEME_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Adresse / Repère
                </label>
                <input
                  type="text"
                  value={adresse}
                  onChange={(e) => setAdresse(e.target.value)}
                  placeholder="Ex. 15 Avenue Habib Bourguiba"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Description détaillée *
                </label>
                <textarea
                  required
                  minLength={10}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Décrivez précisément l’état de la voirie ou l’obstruction..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Localisation sur carte OSM + Zone administrative */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-slate-700 flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-rose-600" />
                  Localisation (recherche ou clic sur la carte)
                </label>
                <span className="text-xs font-mono text-slate-500">
                  {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                </span>
              </div>

              <div className="relative">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={geoQuery}
                    onChange={(e) => setGeoQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleGeoSearch();
                      }
                    }}
                    placeholder="Rechercher une adresse ou un lieu (Geoapify)..."
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => void handleGeoSearch()}
                    disabled={geoLoading}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 disabled:opacity-50"
                  >
                    <Search className="w-3.5 h-3.5" />
                    {geoLoading ? 'Recherche...' : 'Localiser'}
                  </button>
                </div>

                {geoSuggestions.length > 0 && (
                  <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg divide-y divide-slate-100 max-h-48 overflow-y-auto">
                    {geoSuggestions.map((item, idx) => (
                      <button
                        key={`${item.latitude}-${item.longitude}-${idx}`}
                        type="button"
                        onClick={() => applyGeoSuggestion(item)}
                        className="w-full text-left px-3 py-2 text-xs hover:bg-sky-50 flex items-start justify-between gap-2"
                      >
                        <span className="text-slate-800 font-medium">{item.formatted}</span>
                        <span className="text-slate-400 font-mono shrink-0">
                          {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {geoNotice && (
                <p className="text-xs text-slate-500">{geoNotice}</p>
              )}

              <LeafletMap
                heightClass="h-56"
                pickerPosition={coords}
                onPickLocation={(lat, lng) => void handleMapPickLocation(lat, lng)}
              />
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="text-slate-700 font-medium">Zone géographique * :</label>
                <select
                  required
                  value={selectedZoneId}
                  onChange={(e) => setSelectedZoneId(Number(e.target.value))}
                  className="rounded border border-slate-300 px-2.5 py-1.5 bg-white text-slate-800 flex-1 min-w-[200px]"
                >
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.nom} ({z.typeZone})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Questionnaire de sévérité (QuestionnaireService) */}
            <div className="space-y-3 p-4 rounded-xl border border-slate-200 bg-slate-50/70">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Questionnaire d’évaluation de la gravité
                </h3>
                <span
                  className={`text-xs font-medium px-2.5 py-0.5 rounded-md border ${PRIORITE_COLORS[previewPriority]}`}
                >
                  Priorité suggérée : {PRIORITE_LABELS[previewPriority]}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {QUESTIONNAIRE_DEFINITION.map((q) => (
                  <div key={q.code}>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {q.label}
                    </label>
                    <select
                      value={answers[q.code]}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [q.code]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                    >
                      {q.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            {/* Photos facultatives */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-slate-700">
                Photos avant intervention (facultatif, max 4)
              </label>
              <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-slate-300 hover:border-sky-400 cursor-pointer text-sm text-slate-600 bg-slate-50">
                <Upload className="w-4 h-4" />
                Ajouter des images
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
              {photos.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {photos.map((p, idx) => (
                    <div
                      key={idx}
                      className="relative w-20 h-20 rounded-lg overflow-hidden border border-slate-200"
                    >
                      <img
                        src={p.dataUrl}
                        alt={p.nomFichier}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute top-0.5 right-0.5 bg-slate-900/70 text-white rounded-full p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-lg bg-sky-600 text-white text-sm font-medium hover:bg-sky-700 disabled:opacity-50"
              >
                {submitting ? 'Enregistrement…' : 'Confirmer et envoyer'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
