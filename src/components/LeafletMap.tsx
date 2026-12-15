import L from 'leaflet';
import { useEffect, useRef } from 'react';
import {
  STATUT_MARKER_HEX,
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
} from '../constants';
import type { SignalementSummary } from '../types';

export interface MapFocusLocation {
  lat: number;
  lng: number;
  label?: string;
  zoom?: number;
}

interface LeafletMapProps {
  signalements?: SignalementSummary[];
  selectedId?: number | null;
  onSelectSignalement?: (id: number) => void;
  onClearSelection?: () => void;
  pickerPosition?: { lat: number; lng: number } | null;
  onPickLocation?: (lat: number, lng: number) => void;
  focusLocation?: MapFocusLocation | null;
  heightClass?: string;
}

export function LeafletMap({
  signalements = [],
  selectedId,
  onSelectSignalement,
  onClearSelection,
  pickerPosition,
  onPickLocation,
  focusLocation,
  heightClass = 'h-[460px]',
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<number, { marker: L.CircleMarker; color: string }>>(new Map());
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const focusMarkerRef = useRef<L.Marker | null>(null);
  const hasFittedRef = useRef(false);

  const onSelectRef = useRef(onSelectSignalement);
  onSelectRef.current = onSelectSignalement;
  const onClearRef = useRef(onClearSelection);
  onClearRef.current = onClearSelection;
  const onPickRef = useRef(onPickLocation);
  onPickRef.current = onPickLocation;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialCenter: [number, number] = pickerPosition
      ? [pickerPosition.lat, pickerPosition.lng]
      : [36.812, 10.186];

    const map = L.map(containerRef.current, {
      center: initialCenter,
      zoom: pickerPosition ? 13 : 12,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onPickRef.current) {
        onPickRef.current(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      } else if (onClearRef.current) {
        onClearRef.current();
      }
    });

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      markersByIdRef.current.clear();
      pickerMarkerRef.current = null;
      focusMarkerRef.current = null;
      hasFittedRef.current = false;
    };
  }, []);

  // Build signalement markers without tearing down popups on selection change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    markersByIdRef.current.clear();

    const coords: Array<[number, number]> = [];

    for (const s of signalements) {
      if (!Number.isFinite(s.latitude) || !Number.isFinite(s.longitude)) continue;
      coords.push([s.latitude, s.longitude]);
      const color = STATUT_MARKER_HEX[s.statut] || '#334155';
      const isSelected = selectedId === s.id;
      const marker = L.circleMarker([s.latitude, s.longitude], {
        radius: isSelected ? 11 : 8,
        color: isSelected ? '#142D4E' : '#ffffff',
        weight: isSelected ? 3.5 : 2,
        fillColor: color,
        fillOpacity: isSelected ? 1 : 0.92,
      });

      const popupEl = document.createElement('div');
      popupEl.className = 'text-xs space-y-1 min-w-[195px]';

      const titleEl = document.createElement('div');
      titleEl.className = 'font-bold text-[#142D4E]';
      titleEl.textContent = `${s.reference} — ${s.titre}`;
      popupEl.appendChild(titleEl);

      const typeEl = document.createElement('div');
      typeEl.className = 'text-slate-600';
      typeEl.textContent = TYPE_PROBLEME_LABELS[s.typeProbleme] || s.typeProbleme;
      popupEl.appendChild(typeEl);

      const statutEl = document.createElement('div');
      statutEl.className = 'text-slate-500 font-semibold';
      statutEl.textContent = STATUT_SIGNALEMENT_LABELS[s.statut] || s.statut;
      popupEl.appendChild(statutEl);

      if (onSelectRef.current) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Voir le dossier';
        btn.className =
          'mt-1.5 px-2.5 py-1 rounded bg-[#2878C8] text-white text-xs font-bold hover:bg-[#1E62A8] cursor-pointer';
        btn.onclick = (ev) => {
          ev.stopPropagation();
          onSelectRef.current?.(s.id);
        };
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectRef.current?.(s.id);
      });
      marker.addTo(group);
      markersByIdRef.current.set(s.id, { marker, color });
    }

    if (!hasFittedRef.current && coords.length > 0 && !pickerPosition && !focusLocation) {
      hasFittedRef.current = true;
      if (coords.length > 1) {
        map.fitBounds(L.latLngBounds(coords), { padding: [40, 40], maxZoom: 15, animate: false });
      } else {
        map.setView(coords[0], 14, { animate: false });
      }
    }
  }, [signalements]);

  // Update active marker styling without destroying open popups
  useEffect(() => {
    markersByIdRef.current.forEach(({ marker, color }, id) => {
      const isSelected = selectedId === id;
      marker.setRadius(isSelected ? 11 : 8);
      marker.setStyle({
        color: isSelected ? '#142D4E' : '#ffffff',
        weight: isSelected ? 3.5 : 2,
        fillColor: color,
        fillOpacity: isSelected ? 1 : 0.92,
      });
      if (isSelected) {
        marker.bringToFront();
      }
    });
  }, [selectedId]);

  // Update picker marker (supports click & drag)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!pickerPosition) {
      if (pickerMarkerRef.current) {
        pickerMarkerRef.current.remove();
        pickerMarkerRef.current = null;
      }
      return;
    }

    const pos: [number, number] = [pickerPosition.lat, pickerPosition.lng];
    if (!pickerMarkerRef.current) {
      const pinIcon = L.divIcon({
        className: 'ct-leaflet-pin-icon',
        html: '<svg width="30" height="38" viewBox="0 0 24 30" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.37 0 0 5.37 0 12c0 8.5 12 18 12 18s12-9.5 12-18c0-6.63-5.37-12-12-12z" fill="#DC2626" stroke="#FFFFFF" stroke-width="2"/><circle cx="12" cy="11.5" r="4" fill="#FFFFFF"/></svg>',
        iconSize: [30, 38],
        iconAnchor: [15, 38],
      });
      const marker = L.marker(pos, {
        icon: pinIcon,
        draggable: Boolean(onPickRef.current),
      }).addTo(map);
      marker.on('dragend', () => {
        const ll = marker.getLatLng();
        onPickRef.current?.(Number(ll.lat.toFixed(6)), Number(ll.lng.toFixed(6)));
      });
      pickerMarkerRef.current = marker;
    } else {
      pickerMarkerRef.current.setLatLng(pos);
    }
    map.panTo(pos, { animate: true });
  }, [pickerPosition]);

  // Update focused Geoapify address target pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (focusMarkerRef.current) {
      focusMarkerRef.current.remove();
      focusMarkerRef.current = null;
    }
    if (focusLocation && Number.isFinite(focusLocation.lat) && Number.isFinite(focusLocation.lng)) {
      const targetIcon = L.divIcon({
        className: 'ct-leaflet-pin-icon',
        html: '<div style="width:26px;height:26px;border-radius:9999px;background:#DC2626;border:3px solid #FFFFFF;box-shadow:0 3px 10px rgba(20,45,78,0.35);display:flex;align-items:center;justify-content:center;"><span style="width:8px;height:8px;border-radius:9999px;background:#FFFFFF;display:block;"></span></div>',
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      const marker = L.marker([focusLocation.lat, focusLocation.lng], {
        icon: targetIcon,
        zIndexOffset: 900,
      }).addTo(map);
      if (focusLocation.label) {
        marker.bindTooltip(focusLocation.label, { direction: 'top', offset: [0, -14] });
      }
      focusMarkerRef.current = marker;
      map.setView([focusLocation.lat, focusLocation.lng], focusLocation.zoom ?? 15, {
        animate: true,
      });
    }
  }, [focusLocation]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl border border-border-subtle overflow-hidden bg-light-surface-variant ${heightClass}`}
    />
  );
}
