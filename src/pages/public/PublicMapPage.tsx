import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api, type GeoLocationSuggestion } from '../../api';
import { LeafletMap, type MapFocusLocation } from '../../components/LeafletMap';
import {
  EmptyState,
  MaterialIcon,
  PriorityBadge,
  StatusBadge,
  formatDateFr,
} from '../../components/ui/CivicPrimitives';
import {
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_ICONS,
  TYPE_PROBLEME_LABELS,
} from '../../constants';
import type { NavParams, RouteId } from '../../routes';
import type {
  SignalementSummary,
  StatutSignalement,
  TypeProbleme,
  Utilisateur,
  ZoneGeographique,
} from '../../types';

interface PublicMapPageProps {
  currentUser: Utilisateur | null;
  signalements: SignalementSummary[];
  zones: ZoneGeographique[];
  onNavigate: (routeId: RouteId, params?: NavParams) => void;
}

interface FocusedAddressState extends MapFocusLocation {
  zoneName?: string | null;
}

export function PublicMapPage({
  currentUser,
  signalements,
  zones,
  onNavigate,
}: PublicMapPageProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | TypeProbleme>('ALL');
  const [statutFilter, setStatutFilter] = useState<'ALL' | StatutSignalement>('ALL');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [geoSuggestions, setGeoSuggestions] = useState<GeoLocationSuggestion[]>([]);
  const [geoMenuOpen, setGeoMenuOpen] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoNotice, setGeoNotice] = useState<string | null>(null);
  const [focusedAddress, setFocusedAddress] = useState<FocusedAddressState | null>(null);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return signalements.filter((s) => {
      if (typeFilter !== 'ALL' && s.typeProbleme !== typeFilter) return false;
      if (statutFilter !== 'ALL' && s.statut !== statutFilter) return false;
      if (zoneFilter !== 'ALL' && String(s.idZone) !== zoneFilter) return false;
      if (q) {
        const hay = `${s.reference} ${s.titre} ${s.description} ${s.adresse || ''} ${
          s.zoneNom || ''
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [signalements, search, typeFilter, statutFilter, zoneFilter]);

  const selectedSignalement = useMemo(
    () => filtered.find((s) => s.id === selectedId) || null,
    [filtered, selectedId]
  );

  const hasActiveFilters =
    search.trim() !== '' ||
    typeFilter !== 'ALL' ||
    statutFilter !== 'ALL' ||
    zoneFilter !== 'ALL' ||
    focusedAddress !== null;

  // Live Geoapify address autocomplete
  useEffect(() => {
    const q = search.trim();
    if (q.length < 3) {
      setGeoSuggestions([]);
      setGeoMenuOpen(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.geoAutocomplete(q, 36.812, 10.186, 5);
        if (cancelled) return;
        const list = res.suggestions || [];
        setGeoSuggestions(list);
        setGeoMenuOpen(list.length > 0);
      } catch {
        if (!cancelled) {
          setGeoSuggestions([]);
          setGeoMenuOpen(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [search]);

  // Dismiss dropdown / preview on outside click or Escape
  useEffect(() => {
    const handleOutsideClick = (ev: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(ev.target as Node)) {
        setGeoMenuOpen(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      if (geoMenuOpen) {
        setGeoMenuOpen(false);
        return;
      }
      if (selectedId !== null) {
        setSelectedId(null);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [geoMenuOpen, selectedId]);

  const applyGeoFocus = (item: GeoLocationSuggestion) => {
    const label = item.formatted || item.addressLine1 || `${item.latitude.toFixed(5)}, ${item.longitude.toFixed(5)}`;
    setFocusedAddress({
      lat: item.latitude,
      lng: item.longitude,
      label,
      zoneName: item.suggestedZoneName ?? null,
      zoom: 15,
    });
    setGeoMenuOpen(false);
    setGeoNotice(null);

    const qLower = label.trim().toLowerCase();
    const hasLiteralMatch =
      Boolean(qLower) &&
      signalements.some((s) => {
        const hay = `${s.reference} ${s.titre} ${s.description} ${s.adresse || ''} ${s.zoneNom || ''}`.toLowerCase();
        return hay.includes(qLower);
      });
    if (!hasLiteralMatch) {
      setSearch('');
    }
  };

  const handleGeoLookup = async () => {
    const q = search.trim();
    if (q.length < 2) return;
    if (geoMenuOpen && geoSuggestions.length > 0) {
      applyGeoFocus(geoSuggestions[0]);
      return;
    }
    setGeoLoading(true);
    setGeoNotice(null);
    try {
      const res = await api.geoGeocode(q, 5);
      const list = res.suggestions || [];
      if (list.length > 0) {
        applyGeoFocus(list[0]);
      } else {
        setGeoNotice(res.message || `Aucune adresse localisée pour « ${q} ».`);
      }
    } catch {
      setGeoNotice('Service de géocodage Geoapify temporairement indisponible.');
    } finally {
      setGeoLoading(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setTypeFilter('ALL');
    setStatutFilter('ALL');
    setZoneFilter('ALL');
    setFocusedAddress(null);
    setGeoSuggestions([]);
    setGeoMenuOpen(false);
    setGeoNotice(null);
  };

  const openDetail = (id: number) => {
    if (currentUser?.role === 'CITOYEN') {
      onNavigate('CITIZEN_REPORT_DETAIL', { idSignalement: id });
    } else if (currentUser?.role === 'ADMINISTRATEUR') {
      onNavigate('ALL_REPORTS', { idSignalement: id });
    } else {
      onNavigate('PUBLIC_REPORT_DETAIL', { idSignalement: id });
    }
  };

  const filterPanel = (
    <div className="space-y-4">
      <div ref={searchWrapRef}>
        <label htmlFor="pm-search" className="block text-xs font-bold uppercase text-light-on-surface-variant mb-1.5">
          Recherche (mot-clé ou adresse)
        </label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-light-outline pointer-events-none">
            <MaterialIcon name="search" size={18} />
          </span>
          <input
            id="pm-search"
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setGeoNotice(null);
            }}
            onFocus={() => {
              if (geoSuggestions.length > 0) setGeoMenuOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleGeoLookup();
              }
            }}
            placeholder="Adresse, rue, référence..."
            className="ct-input pl-10 pr-9"
          />
          {search.trim() !== '' && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setGeoSuggestions([]);
                setGeoMenuOpen(false);
                setGeoNotice(null);
              }}
              aria-label="Effacer la recherche"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md text-light-outline hover:bg-light-surface-variant flex items-center justify-center cursor-pointer"
            >
              <MaterialIcon name="close" size={16} />
            </button>
          )}

          {geoMenuOpen && geoSuggestions.length > 0 && (
            <div
              role="listbox"
              aria-label="Suggestions d'adresse Geoapify"
              className="absolute left-0 right-0 top-full mt-1 z-30 rounded-lg border border-border-default bg-surface shadow-lg divide-y divide-border-subtle max-h-56 overflow-y-auto"
            >
              {geoSuggestions.map((item, idx) => (
                <button
                  key={`${item.latitude}-${item.longitude}-${idx}`}
                  type="button"
                  onClick={() => applyGeoFocus(item)}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-light-primary-container flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <MaterialIcon name="location_on" size={15} className="text-primary-blue shrink-0" />
                    <span className="truncate font-semibold text-primary-navy">{item.formatted}</span>
                  </span>
                  {item.suggestedZoneName && (
                    <span className="text-primary-blue font-bold shrink-0">{item.suggestedZoneName}</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        {search.trim().length >= 3 && (
          <button
            type="button"
            onClick={() => void handleGeoLookup()}
            disabled={geoLoading}
            className="mt-2 w-full ct-btn-secondary text-xs min-h-[34px] py-1.5"
          >
            <MaterialIcon name="location_searching" size={15} />
            <span>{geoLoading ? 'Localisation...' : 'Localiser cette adresse sur la carte'}</span>
          </button>
        )}
        {geoNotice && (
          <p className="mt-1.5 text-xs text-status-in-progress font-semibold">{geoNotice}</p>
        )}
      </div>

      <div>
        <label htmlFor="pm-type" className="block text-xs font-bold uppercase text-light-on-surface-variant mb-1.5">
          Catégorie
        </label>
        <select
          id="pm-type"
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
      </div>

      <div>
        <label htmlFor="pm-statut" className="block text-xs font-bold uppercase text-light-on-surface-variant mb-1.5">
          Statut
        </label>
        <select
          id="pm-statut"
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

      <div>
        <label htmlFor="pm-zone" className="block text-xs font-bold uppercase text-light-on-surface-variant mb-1.5">
          Zone géographique
        </label>
        <select
          id="pm-zone"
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

      {hasActiveFilters && (
        <button type="button" onClick={resetFilters} className="ct-btn-secondary w-full">
          <MaterialIcon name="restart_alt" size={16} />
          <span>Réinitialiser les filtres</span>
        </button>
      )}
    </div>
  );

  const isPublicMode = !currentUser;

  return (
    <div className={isPublicMode ? 'max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5' : 'space-y-5'}>
      {/* Header banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-primary-navy">
            Carte publique des signalements
          </h1>
          <p className="text-sm text-light-on-surface-variant mt-0.5">
            Consultez les incidents urbains géolocalisés et suivez les interventions municipales.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden ct-btn-secondary"
          >
            <MaterialIcon name="tune" size={18} />
            <span>Filtres ({filtered.length})</span>
          </button>
          {(!currentUser || currentUser.role === 'CITOYEN') && (
            <button
              type="button"
              onClick={() => onNavigate('CREATE_REPORT_WIZARD')}
              className="ct-btn-primary"
            >
              <MaterialIcon name="add_circle" size={18} />
              <span>Signaler un problème</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Filter Chips */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-light-on-surface-variant">Filtres actifs :</span>
          {focusedAddress && (
            <button
              type="button"
              onClick={() => setFocusedAddress(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary-container text-primary-navy text-xs font-bold cursor-pointer"
            >
              <MaterialIcon name="location_on" size={14} className="text-primary-blue" />
              <span>{focusedAddress.label}</span>
              <MaterialIcon name="close" size={14} />
            </button>
          )}
          {search.trim() && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary-container text-primary-blue text-xs font-bold cursor-pointer"
            >
              <span>&ldquo;{search.trim()}&rdquo;</span>
              <MaterialIcon name="close" size={14} />
            </button>
          )}
          {typeFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setTypeFilter('ALL')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary-container text-primary-blue text-xs font-bold cursor-pointer"
            >
              <span>{TYPE_PROBLEME_LABELS[typeFilter]}</span>
              <MaterialIcon name="close" size={14} />
            </button>
          )}
          {statutFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setStatutFilter('ALL')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary-container text-primary-blue text-xs font-bold cursor-pointer"
            >
              <span>{STATUT_SIGNALEMENT_LABELS[statutFilter]}</span>
              <MaterialIcon name="close" size={14} />
            </button>
          )}
          {zoneFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setZoneFilter('ALL')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-light-primary-container text-primary-blue text-xs font-bold cursor-pointer"
            >
              <span>{zones.find((z) => String(z.id) === zoneFilter)?.nom || 'Zone'}</span>
              <MaterialIcon name="close" size={14} />
            </button>
          )}
        </div>
      )}

      {mobileFiltersOpen && (
        <div className="lg:hidden ct-card p-4">{filterPanel}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Filter & List Panel */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="hidden lg:block ct-card p-5">{filterPanel}</div>

          <div className="ct-card overflow-hidden">
            <div className="px-4 py-3 border-b border-border-subtle flex items-center justify-between bg-light-surface-variant">
              <span className="text-xs font-bold uppercase tracking-wide text-primary-navy">
                Signalements visibles
              </span>
              <span className="font-mono-stat text-xs font-bold px-2 py-0.5 rounded-full bg-light-primary-container text-primary-blue">
                {filtered.length}
              </span>
            </div>
            <div className="divide-y divide-border-subtle max-h-[420px] overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="p-6 text-center text-sm text-light-on-surface-variant">
                  Aucun signalement trouvé pour ces filtres.
                </div>
              ) : (
                filtered.map((s) => {
                  const selected = s.id === selectedId;
                  return (
                    <div
                      key={s.id}
                      className={`p-3.5 transition-colors cursor-pointer ${
                        selected ? 'bg-light-primary-container/50' : 'hover:bg-light-surface-variant'
                      }`}
                      onClick={() => setSelectedId(s.id)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono-stat text-xs font-bold text-primary-blue">
                          {s.reference}
                        </span>
                        <StatusBadge statut={s.statut} short />
                      </div>
                      <h3 className="text-sm font-bold text-primary-navy mt-1 line-clamp-1">
                        {s.titre}
                      </h3>
                      <div className="flex items-center justify-between gap-2 mt-2 text-xs text-light-on-surface-variant">
                        <span className="inline-flex items-center gap-1 truncate">
                          <MaterialIcon name={TYPE_PROBLEME_ICONS[s.typeProbleme]} size={14} />
                          <span className="truncate">{TYPE_PROBLEME_LABELS[s.typeProbleme]}</span>
                        </span>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            openDetail(s.id);
                          }}
                          className="text-primary-blue font-bold hover:underline shrink-0 cursor-pointer"
                        >
                          Détails →
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </aside>

        {/* Right Interactive Map + Selected Preview */}
        <section className="lg:col-span-8 space-y-4">
          {focusedAddress && (
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-light-primary-container border border-primary-blue/30 text-xs text-primary-navy">
              <div className="flex items-center gap-2 min-w-0">
                <MaterialIcon name="location_on" size={16} className="text-primary-blue shrink-0" />
                <span className="font-bold truncate">
                  Adresse localisée : {focusedAddress.label}
                  {focusedAddress.zoneName ? ` (${focusedAddress.zoneName})` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFocusedAddress(null)}
                className="inline-flex items-center gap-1 text-primary-blue font-bold hover:underline shrink-0 cursor-pointer"
              >
                <MaterialIcon name="close" size={14} />
                <span>Effacer</span>
              </button>
            </div>
          )}

          <div className="ct-card p-3 space-y-3">
            <LeafletMap
              signalements={filtered}
              selectedId={selectedId}
              onSelectSignalement={(id) => setSelectedId(id)}
              onClearSelection={() => setSelectedId(null)}
              focusLocation={focusedAddress}
              heightClass="h-[460px] sm:h-[520px]"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-1 text-xs text-light-on-surface-variant">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#4338CA]" />
                  <span>En attente / Affecté</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#0369A1]" />
                  <span>Validé</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#B45309]" />
                  <span>Intervention en cours</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" />
                  <span>Résolu</span>
                </span>
              </div>
              <span>Cliquez sur un marqueur pour prévisualiser</span>
            </div>
          </div>

          {selectedSignalement ? (
            <div className="ct-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-primary-blue">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-stat text-xs font-bold text-primary-blue">
                    {selectedSignalement.reference}
                  </span>
                  <StatusBadge statut={selectedSignalement.statut} />
                  <PriorityBadge
                    priorite={selectedSignalement.priorite || selectedSignalement.prioriteSuggeree}
                  />
                </div>
                <h2 className="font-display text-lg font-bold text-primary-navy">
                  {selectedSignalement.titre}
                </h2>
                <p className="text-sm text-light-on-surface-variant line-clamp-2">
                  {selectedSignalement.description}
                </p>
                <p className="text-xs text-light-outline">
                  {selectedSignalement.zoneNom}
                  {selectedSignalement.adresse ? ` • ${selectedSignalement.adresse}` : ''} •{' '}
                  {formatDateFr(selectedSignalement.dateCreation)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => openDetail(selectedSignalement.id)}
                  className="ct-btn-primary"
                >
                  <MaterialIcon name="visibility" size={18} />
                  <span>Ouvrir le dossier</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Fermer l'aperçu"
                  className="w-10 h-10 rounded-lg border border-border-default bg-surface text-primary-navy hover:bg-light-surface-variant flex items-center justify-center cursor-pointer"
                >
                  <MaterialIcon name="close" size={18} />
                </button>
              </div>
            </div>
          ) : (
            filtered.length === 0 && (
              <EmptyState
                icon="map"
                title="Aucun signalement affiché"
                description="Modifiez vos critères de recherche ou réinitialisez les filtres pour afficher les signalements."
                actionLabel="Réinitialiser"
                onAction={resetFilters}
              />
            )
          )}
        </section>
      </div>
    </div>
  );
}
