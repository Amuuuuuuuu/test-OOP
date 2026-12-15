import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api, type GeoLocationSuggestion } from '../../api';
import { LeafletMap } from '../../components/LeafletMap';
import { MaterialIcon } from '../../components/ui/CivicPrimitives';
import { QUESTIONNAIRE_DEFINITION, TYPE_PROBLEME_LABELS } from '../../constants';
import type { NavParams, RouteId } from '../../routes';
import type {
  QuestionDefinition,
  SignalementSummary,
  TypeProbleme,
  Utilisateur,
  ZoneGeographique,
} from '../../types';

interface CreateReportWizardPageProps {
  currentUser: Utilisateur | null;
  zones: ZoneGeographique[];
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
  onCreated: () => Promise<void>;
}

interface PendingPhoto {
  id: string;
  name: string;
  contentType: string;
  base64Data: string;
  previewUrl: string;
  sizeBytes: number;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

function makeOperationUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `op-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function makeTrackingCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function CreateReportWizardPage({
  currentUser,
  zones,
  onNavigate,
  onCreated,
}: CreateReportWizardPageProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [idOperation] = useState<string>(() => makeOperationUuid());
  const [clientTrackingCode] = useState<string>(() => makeTrackingCode());

  // Step 1
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [typeProbleme, setTypeProbleme] = useState<TypeProbleme>('NID_DE_POULE');

  // Step 2
  const [idZone, setIdZone] = useState<number>(zones[0]?.id || 1);
  const [adresse, setAdresse] = useState('');
  const [latitude, setLatitude] = useState<number>(36.812);
  const [longitude, setLongitude] = useState<number>(10.186);
  const [geoQuery, setGeoQuery] = useState('');
  const [geoSuggestions, setGeoSuggestions] = useState<GeoLocationSuggestion[]>([]);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const skipNextAutocompleteRef = useRef(false);
  const geoSearchWrapRef = useRef<HTMLDivElement | null>(null);

  // Step 3
  const [questions, setQuestions] = useState<QuestionDefinition[]>(QUESTIONNAIRE_DEFINITION);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  // Step 4
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Step 5
  const [anonymousMode, setAnonymousMode] = useState<boolean>(!currentUser);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 6 (confirmation)
  const [createdResult, setCreatedResult] = useState<
    (SignalementSummary & { codeSuivi?: string }) | null
  >(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (zones.length > 0 && !zones.some((z) => z.id === idZone)) {
      setIdZone(zones[0].id);
    }
  }, [zones, idZone]);

  useEffect(() => {
    let active = true;
    api
      .getQuestionnaire()
      .then((res) => {
        if (!active || !res.questions?.length) return;
        setQuestions(res.questions);
        setAnswers((prev) => {
          const next = { ...prev };
          for (const q of res.questions) {
            if (!next[q.code] && q.options[0]) {
              next[q.code] = q.options[0].value;
            }
          }
          return next;
        });
      })
      .catch(() => {
        // Fallback to local QUESTIONNAIRE_DEFINITION
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setAnswers((prev) => {
      const next = { ...prev };
      for (const q of questions) {
        if (!next[q.code] && q.options[0]) {
          next[q.code] = q.options[0].value;
        }
      }
      return next;
    });
  }, [questions]);

  const handleZoneSelect = (newId: number) => {
    setIdZone(newId);
    const z = zones.find((item) => item.id === newId);
    if (z?.center) {
      setLatitude(z.center.lat);
      setLongitude(z.center.lng);
    }
  };

  useEffect(() => {
    if (step !== 2) return;
    if (skipNextAutocompleteRef.current) {
      skipNextAutocompleteRef.current = false;
      return;
    }
    const q = geoQuery.trim();
    if (q.length < 3) {
      setGeoSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.geoAutocomplete(q, latitude, longitude, 5);
        if (!cancelled) {
          setGeoSuggestions(res.suggestions || []);
        }
      } catch {
        if (!cancelled) {
          setGeoSuggestions([]);
        }
      }
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [geoQuery, step, latitude, longitude]);

  useEffect(() => {
    const onMouseDown = (ev: MouseEvent) => {
      if (geoSearchWrapRef.current && !geoSearchWrapRef.current.contains(ev.target as Node)) {
        setGeoSuggestions([]);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  const applyGeoSuggestion = (s: GeoLocationSuggestion) => {
    skipNextAutocompleteRef.current = true;
    setLatitude(Number(s.latitude.toFixed(6)));
    setLongitude(Number(s.longitude.toFixed(6)));
    setAdresse(s.formatted || s.addressLine1 || '');
    setGeoQuery(s.formatted || s.addressLine1 || '');
    if (s.suggestedZoneId && zones.some((z) => z.id === s.suggestedZoneId)) {
      setIdZone(s.suggestedZoneId);
    }
    setGeoSuggestions([]);
    setGeoStatus(`Localisation sélectionnée : ${s.formatted}`);
  };

  const handleGeoSearch = async () => {
    const q = geoQuery.trim();
    if (q.length < 3) {
      setGeoStatus('Saisissez au moins 3 caractères pour rechercher une adresse.');
      return;
    }
    setGeoLoading(true);
    setGeoStatus(null);
    try {
      const res = await api.geoAutocomplete(q, latitude, longitude, 5);
      setGeoSuggestions(res.suggestions || []);
      if (!res.suggestions?.length) {
        setGeoStatus(res.message || 'Aucune suggestion trouvée.');
      }
    } catch (err) {
      setGeoStatus(err instanceof Error ? err.message : 'Erreur de géolocalisation.');
    } finally {
      setGeoLoading(false);
    }
  };

  const handleBrowserGps = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Géolocalisation navigateur non prise en charge.');
      return;
    }
    setGeoLoading(true);
    setGeoStatus('Acquisition de votre position GPS...');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setLatitude(lat);
        setLongitude(lng);
        try {
          const rev = await api.geoReverse(lat, lng);
          if (rev.suggestions?.[0]) {
            applyGeoSuggestion(rev.suggestions[0]);
          } else {
            setGeoStatus(`Position capturée (${lat}, ${lng}).`);
          }
        } catch {
          setGeoStatus(`Position capturée (${lat}, ${lng}).`);
        } finally {
          setGeoLoading(false);
        }
      },
      () => {
        setGeoLoading(false);
        setGeoStatus('Autorisation GPS refusée ou position indisponible.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleMapPick = async (lat: number, lng: number) => {
    setLatitude(lat);
    setLongitude(lng);
    try {
      const rev = await api.geoReverse(lat, lng);
      if (rev.suggestions?.[0]) {
        const s = rev.suggestions[0];
        if (s.formatted) setAdresse(s.formatted);
        if (s.suggestedZoneId && zones.some((z) => z.id === s.suggestedZoneId)) {
          setIdZone(s.suggestedZoneId);
        }
      }
    } catch {
      // non-blocking
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList) return;
    setPhotoError(null);
    const items = Array.from(fileList).slice(0, 4 - photos.length);
    for (const file of items) {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setPhotoError('Formats acceptés : JPEG, PNG, WebP ou GIF uniquement.');
        continue;
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        setPhotoError(`Le fichier ${file.name} dépasse la limite de 5 Mo.`);
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Lecture impossible'));
        reader.readAsDataURL(file);
      });
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setPhotos((prev) => [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          name: file.name,
          contentType: file.type,
          base64Data,
          previewUrl: dataUrl,
          sizeBytes: file.size,
        },
      ]);
    }
  };

  const validateStep = (targetStep: number): boolean => {
    setError(null);
    if (step === 1 && targetStep > 1) {
      if (titre.trim().length < 4) {
        setError('Veuillez saisir un titre clair (au moins 4 caractères).');
        return false;
      }
      if (description.trim().length < 10) {
        setError('Veuillez décrire le problème en au moins 10 caractères.');
        return false;
      }
    }
    if (step === 2 && targetStep > 2) {
      if (!idZone || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        setError('Veuillez sélectionner une zone géographique et une localisation valide.');
        return false;
      }
    }
    return true;
  };

  const goStep = (target: 1 | 2 | 3 | 4 | 5) => {
    if (validateStep(target)) {
      setStep(target);
    }
  };

  const selectedZone = useMemo(
    () => zones.find((z) => z.id === idZone) || null,
    [zones, idZone]
  );

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const reponsesQuestionnaire = questions.map((q) => ({
        codeQuestion: q.code,
        valeurReponse: answers[q.code] || q.options[0]?.value || '',
      }));

      const isAnon = !currentUser || anonymousMode;
      const effectiveCode = isAnon ? clientTrackingCode : undefined;

      const created = (await api.createSignalement({
        idOperation,
        titre: titre.trim(),
        description: description.trim(),
        typeProbleme,
        idZone,
        adresse: adresse.trim() || undefined,
        latitude,
        longitude,
        creeAnonymement: isAnon,
        codeSuivi: effectiveCode,
        reponsesQuestionnaire,
      })) as SignalementSummary & { codeSuivi?: string };

      const trackingSecret = created.codeSuivi || effectiveCode;

      // Upload attached images sequentially with tracking code if anonymous
      for (const p of photos) {
        await api.uploadPieceJointe({
          idSignalement: created.id,
          categoriePieceJointe: 'AVANT_INTERVENTION',
          nomFichier: p.name,
          contentType: p.contentType,
          base64Data: p.base64Data,
          description: 'Photo initiale du signalement',
          codeSuivi: trackingSecret,
        });
      }

      setCreatedResult({
        ...created,
        ...(isAnon && trackingSecret ? { codeSuivi: trackingSecret } : {}),
      });
      setStep(6);
      await onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la soumission.');
    } finally {
      setSubmitting(false);
    }
  };

  const stepLabels = [
    { id: 1 as const, label: 'Description' },
    { id: 2 as const, label: 'Localisation' },
    { id: 3 as const, label: 'Gravité' },
    { id: 4 as const, label: 'Pièces jointes' },
    { id: 5 as const, label: 'Validation' },
  ];

  const isPublicMode = !currentUser;

  return (
    <div className={isPublicMode ? 'max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-6' : 'max-w-4xl mx-auto space-y-6'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">
            Créer un signalement
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Décrivez l&apos;anomalie constatée sur la voirie ou les trottoirs en quelques étapes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('PUBLIC_MAP')}
          className="ct-btn-secondary"
        >
          <MaterialIcon name="arrow_back" size={16} />
          <span>Retour à la carte</span>
        </button>
      </div>

      {/* Stepper */}
      {step < 6 && (
        <div className="ct-card p-4 overflow-x-auto">
          <ol className="flex items-center justify-between gap-2 min-w-[540px]">
            {stepLabels.map((item) => {
              const active = step === item.id;
              const completed = step > item.id;
              return (
                <li key={item.id} className="flex items-center gap-2 flex-1">
                  <button
                    type="button"
                    disabled={item.id > step}
                    onClick={() => item.id <= step && setStep(item.id)}
                    className={`flex items-center gap-2 text-left cursor-pointer disabled:cursor-default ${
                      active
                        ? 'text-primary-navy font-bold'
                        : completed
                          ? 'text-teal-dark font-bold'
                          : 'text-light-outline'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-primary-blue text-white'
                          : completed
                            ? 'bg-secondary-teal text-white'
                            : 'bg-light-surface-variant border border-border-default text-light-outline'
                      }`}
                    >
                      {completed ? <MaterialIcon name="check" size={15} /> : item.id}
                    </span>
                    <span className="text-xs sm:text-sm whitespace-nowrap">{item.label}</span>
                  </button>
                  {item.id < 5 && <div className="h-px flex-1 bg-border-subtle" />}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-status-rejected-bg border border-status-rejected-border text-status-rejected text-sm flex items-start gap-2.5"
        >
          <MaterialIcon name="error" size={18} className="mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Step 1: Description */}
      {step === 1 && (
        <div className="ct-card p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-primary-navy">
            1. Nature et description du problème
          </h2>

          <div>
            <label htmlFor="wiz-type" className="block text-sm font-bold text-primary-navy mb-1.5">
              Catégorie d&apos;anomalie *
            </label>
            <select
              id="wiz-type"
              value={typeProbleme}
              onChange={(e) => setTypeProbleme(e.target.value as TypeProbleme)}
              className="ct-input"
            >
              {(Object.keys(TYPE_PROBLEME_LABELS) as TypeProbleme[]).map((t) => (
                <option key={t} value={t}>
                  {TYPE_PROBLEME_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between mb-1.5">
              <label htmlFor="wiz-titre" className="text-sm font-bold text-primary-navy">
                Titre court *
              </label>
              <span className="text-xs text-light-outline">{titre.length}/120</span>
            </div>
            <input
              id="wiz-titre"
              type="text"
              maxLength={120}
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Ex: Nid-de-poule profond devant le lycée"
              className="ct-input"
            />
          </div>

          <div>
            <div className="flex justify-between mb-1.5">
              <label htmlFor="wiz-desc" className="text-sm font-bold text-primary-navy">
                Description détaillée *
              </label>
              <span className="text-xs text-light-outline">{description.length}/1000</span>
            </div>
            <textarea
              id="wiz-desc"
              rows={4}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Précisez les repères visuels, l'ampleur des dégâts et les risques observés..."
              className="ct-input min-h-[110px]"
            />
          </div>

          <div className="flex justify-end">
            <button type="button" onClick={() => goStep(2)} className="ct-btn-primary">
              <span>Continuer vers la localisation</span>
              <MaterialIcon name="arrow_forward" size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Localisation */}
      {step === 2 && (
        <div className="ct-card p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-primary-navy">
              2. Localisation géographique
            </h2>
            <button
              type="button"
              onClick={handleBrowserGps}
              disabled={geoLoading}
              className="ct-btn-secondary"
            >
              <MaterialIcon name="my_location" size={16} />
              <span>Utiliser ma position GPS</span>
            </button>
          </div>

          <div ref={geoSearchWrapRef} className="space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={geoQuery}
                  onChange={(e) => setGeoQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleGeoSearch();
                    } else if (e.key === 'Escape') {
                      setGeoSuggestions([]);
                    }
                  }}
                  placeholder="Rechercher une rue ou un lieu (ex: Avenue Habib Bourguiba, Tunis)..."
                  className="ct-input w-full pr-9"
                />
                {geoQuery.trim() !== '' && (
                  <button
                    type="button"
                    onClick={() => {
                      setGeoQuery('');
                      setGeoSuggestions([]);
                    }}
                    aria-label="Effacer la recherche d'adresse"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-light-outline hover:bg-light-surface-variant flex items-center justify-center cursor-pointer"
                  >
                    <MaterialIcon name="close" size={16} />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={handleGeoSearch}
                disabled={geoLoading}
                className="ct-btn-secondary shrink-0"
              >
                <MaterialIcon name="search" size={18} />
                <span>{geoLoading ? 'Recherche...' : 'Rechercher'}</span>
              </button>
            </div>

            {geoSuggestions.length > 0 && (
              <div className="rounded-lg border border-border-subtle divide-y divide-border-subtle bg-light-surface-variant">
                {geoSuggestions.map((s, idx) => (
                  <button
                    key={`${s.latitude}-${s.longitude}-${idx}`}
                    type="button"
                    onClick={() => applyGeoSuggestion(s)}
                    className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-light-primary-container flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="font-bold text-primary-navy">{s.formatted}</span>
                    {s.suggestedZoneName && (
                      <span className="text-primary-blue font-bold shrink-0">
                        {s.suggestedZoneName}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {geoStatus && (
            <p className="text-xs text-primary-blue font-bold flex items-center gap-1.5">
              <MaterialIcon name="location_on" size={15} />
              <span>{geoStatus}</span>
            </p>
          )}

          <div className="space-y-1.5">
            <p className="text-xs text-light-on-surface-variant">
              Cliquez directement sur la carte pour positionner le marqueur avec précision.
            </p>
            <LeafletMap
              pickerPosition={{ lat: latitude, lng: longitude }}
              onPickLocation={handleMapPick}
              heightClass="h-[320px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="wiz-zone" className="block text-sm font-bold text-primary-navy mb-1.5">
                Zone administrative *
              </label>
              <select
                id="wiz-zone"
                value={idZone}
                onChange={(e) => handleZoneSelect(Number(e.target.value))}
                className="ct-input"
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.nom} ({z.typeZone})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="wiz-adresse" className="block text-sm font-bold text-primary-navy mb-1.5">
                Adresse / Repère
              </label>
              <input
                id="wiz-adresse"
                type="text"
                value={adresse}
                onChange={(e) => setAdresse(e.target.value)}
                placeholder="Ex: Devant le n° 45 Avenue de la République"
                className="ct-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="wiz-lat" className="block text-xs font-bold text-light-on-surface-variant mb-1">
                Latitude
              </label>
              <input
                id="wiz-lat"
                type="number"
                step="0.000001"
                value={latitude}
                onChange={(e) => setLatitude(Number(e.target.value))}
                className="ct-input font-mono-stat"
              />
            </div>
            <div>
              <label htmlFor="wiz-lng" className="block text-xs font-bold text-light-on-surface-variant mb-1">
                Longitude
              </label>
              <input
                id="wiz-lng"
                type="number"
                step="0.000001"
                value={longitude}
                onChange={(e) => setLongitude(Number(e.target.value))}
                className="ct-input font-mono-stat"
              />
            </div>
          </div>

          <div className="flex justify-between pt-2">
            <button type="button" onClick={() => setStep(1)} className="ct-btn-secondary">
              <MaterialIcon name="arrow_back" size={16} />
              <span>Précédent</span>
            </button>
            <button type="button" onClick={() => goStep(3)} className="ct-btn-primary">
              <span>Continuer vers la gravité</span>
              <MaterialIcon name="arrow_forward" size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Questionnaire de gravité */}
      {step === 3 && (
        <div className="ct-card p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-primary-navy">
              3. Questionnaire de gravité
            </h2>
            <p className="text-sm text-light-on-surface-variant mt-0.5">
              Vos réponses permettent de calculer automatiquement la priorité suggérée du dossier.
            </p>
          </div>

          <div className="space-y-4">
            {questions.map((q) => (
              <div
                key={q.code}
                className="p-4 rounded-xl border border-border-subtle bg-light-surface-variant space-y-2.5"
              >
                <p className="text-sm font-bold text-primary-navy">{q.label}</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {q.options.map((opt) => {
                    const checked = answers[q.code] === opt.value;
                    return (
                      <label
                        key={opt.value}
                        className={`p-3 rounded-lg border text-xs font-bold cursor-pointer flex items-center gap-2 transition-colors ${
                          checked
                            ? 'bg-light-primary-container border-primary-blue text-primary-navy'
                            : 'bg-surface border-border-subtle text-light-on-surface-variant hover:border-border-default'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.code}
                          value={opt.value}
                          checked={checked}
                          onChange={() =>
                            setAnswers((prev) => ({ ...prev, [q.code]: opt.value }))
                          }
                          className="accent-primary-blue"
                        />
                        <span>{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-between pt-2">
            <button type="button" onClick={() => setStep(2)} className="ct-btn-secondary">
              <MaterialIcon name="arrow_back" size={16} />
              <span>Précédent</span>
            </button>
            <button type="button" onClick={() => goStep(4)} className="ct-btn-primary">
              <span>Continuer vers les photos</span>
              <MaterialIcon name="arrow_forward" size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Pièces jointes */}
      {step === 4 && (
        <div className="ct-card p-6 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-primary-navy">
              4. Photographies du constat (optionnel)
            </h2>
            <p className="text-sm text-light-on-surface-variant mt-0.5">
              Ajoutez jusqu&apos;à 4 images (JPEG, PNG, WebP ou GIF, 5 Mo max par fichier).
            </p>
          </div>

          <label className="block border-2 border-dashed border-border-default hover:border-primary-blue rounded-xl p-8 text-center bg-light-surface-variant cursor-pointer transition-colors">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              disabled={photos.length >= 4}
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="hidden"
            />
            <MaterialIcon name="add_a_photo" size={32} className="text-primary-blue mx-auto mb-2" />
            <p className="text-sm font-bold text-primary-navy">
              {photos.length >= 4
                ? 'Limite de 4 photographies atteinte'
                : 'Cliquez pour sélectionner une ou plusieurs photographies'}
            </p>
            <p className="text-xs text-light-on-surface-variant mt-1">
              Les fichiers sont vérifiés avant enregistrement.
            </p>
          </label>

          {photoError && (
            <p className="text-xs font-bold text-status-rejected">{photoError}</p>
          )}

          {photos.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {photos.map((p) => (
                <div key={p.id} className="ct-card overflow-hidden p-2 space-y-1.5">
                  <img
                    src={p.previewUrl}
                    alt={p.name}
                    className="w-full h-24 object-cover rounded-lg"
                  />
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-primary-navy truncate">
                      {p.name}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((item) => item.id !== p.id))
                      }
                      className="text-status-rejected hover:underline text-xs cursor-pointer"
                      aria-label={`Supprimer ${p.name}`}
                    >
                      <MaterialIcon name="delete" size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-between pt-2">
            <button type="button" onClick={() => setStep(3)} className="ct-btn-secondary">
              <MaterialIcon name="arrow_back" size={16} />
              <span>Précédent</span>
            </button>
            <button type="button" onClick={() => goStep(5)} className="ct-btn-primary">
              <span>Vérifier et envoyer</span>
              <MaterialIcon name="arrow_forward" size={18} />
            </button>
          </div>
        </div>
      )}

      {/* Step 5: Récapitulatif */}
      {step === 5 && (
        <div className="ct-card p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-primary-navy">
            5. Vérification avant soumission
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-light-surface-variant border border-border-subtle space-y-1">
              <div className="text-xs font-bold uppercase text-light-on-surface-variant">
                Anomalie
              </div>
              <div className="font-bold text-primary-navy">{titre}</div>
              <div className="text-xs text-primary-blue font-bold">
                {TYPE_PROBLEME_LABELS[typeProbleme]}
              </div>
              <p className="text-xs text-light-on-surface-variant pt-1">{description}</p>
            </div>
            <div className="p-4 rounded-xl bg-light-surface-variant border border-border-subtle space-y-1">
              <div className="text-xs font-bold uppercase text-light-on-surface-variant">
                Localisation & Pièces jointes
              </div>
              <div className="font-bold text-primary-navy">{selectedZone?.nom || 'Zone'}</div>
              <div className="text-xs text-light-on-surface-variant">
                {adresse || `${latitude}, ${longitude}`}
              </div>
              <div className="text-xs text-light-outline pt-1">
                {photos.length} photographie(s) jointe(s)
              </div>
            </div>
          </div>

          {currentUser && (
            <label className="flex items-start gap-3 p-4 rounded-xl border border-border-subtle bg-light-surface-variant cursor-pointer">
              <input
                type="checkbox"
                checked={anonymousMode}
                onChange={(e) => setAnonymousMode(e.target.checked)}
                className="mt-1 accent-primary-blue"
              />
              <div>
                <div className="text-sm font-bold text-primary-navy">
                  Soumettre ce signalement de façon anonyme
                </div>
                <div className="text-xs text-light-on-surface-variant">
                  Un code de suivi secret sera généré au lieu de l&apos;associer immédiatement à
                  votre compte.
                </div>
              </div>
            </label>
          )}

          {!currentUser && (
            <div className="p-4 rounded-xl bg-light-primary-container/50 border border-border-subtle text-xs text-primary-navy flex items-start gap-2.5">
              <MaterialIcon name="info" size={18} className="text-primary-blue shrink-0" />
              <span>
                En soumettant sans compte, vous recevrez une <strong>référence</strong> et un{' '}
                <strong>code de suivi secret unique</strong> à conserver précieusement.
              </span>
            </div>
          )}

          <div className="flex justify-between pt-2">
            <button type="button" onClick={() => setStep(4)} className="ct-btn-secondary">
              <MaterialIcon name="arrow_back" size={16} />
              <span>Précédent</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="ct-btn-teal"
            >
              <MaterialIcon name={submitting ? 'sync' : 'send'} size={18} />
              <span>{submitting ? 'Envoi en cours...' : 'Soumettre le signalement'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Step 6: Confirmation */}
      {step === 6 && createdResult && (
        <div className="ct-card p-6 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-full bg-status-resolved-bg text-status-resolved flex items-center justify-center mx-auto">
            <MaterialIcon name="check_circle" size={32} />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-primary-navy">
              Signalement enregistré avec succès
            </h2>
            <p className="text-sm text-light-on-surface-variant mt-1">
              Votre dossier a été transmis à l&apos;administration municipale pour validation.
            </p>
          </div>

          <div className="max-w-md mx-auto p-4 rounded-xl bg-light-surface-variant border border-border-subtle space-y-2 text-left">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-light-on-surface-variant">
                Référence
              </span>
              <span className="font-mono-stat text-base font-bold text-primary-blue">
                {createdResult.reference}
              </span>
            </div>
            {createdResult.codeSuivi && (
              <div className="pt-2 border-t border-border-subtle space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-status-rejected">
                    Code de suivi secret
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(createdResult.codeSuivi || '');
                      setCopiedCode(true);
                    }}
                    className="text-xs font-bold text-primary-blue hover:underline cursor-pointer"
                  >
                    {copiedCode ? 'Copié !' : 'Copier le code'}
                  </button>
                </div>
                <div className="font-mono-stat text-sm font-bold text-primary-navy bg-surface px-3 py-2 rounded border border-border-default select-all">
                  {createdResult.codeSuivi}
                </div>
                <p className="text-[11px] text-light-on-surface-variant">
                  Notez ce code maintenant : il est indispensable pour consulter ou rattacher ce
                  signalement anonyme.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                onNavigate(
                  currentUser?.role === 'CITOYEN' && !createdResult.creeAnonymement
                    ? 'CITIZEN_REPORT_DETAIL'
                    : 'PUBLIC_REPORT_DETAIL',
                  { idSignalement: createdResult.id }
                )
              }
              className="ct-btn-primary"
            >
              <MaterialIcon name="visibility" size={18} />
              <span>Voir le dossier</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('PUBLIC_MAP')}
              className="ct-btn-secondary"
            >
              <MaterialIcon name="map" size={18} />
              <span>Retour à la carte publique</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
