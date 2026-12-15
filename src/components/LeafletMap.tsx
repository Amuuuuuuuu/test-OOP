import L from 'leaflet';
import { useEffect, useRef } from 'react';
import {
  STATUT_MARKER_HEX,
  STATUT_SIGNALEMENT_LABELS,
  TYPE_PROBLEME_LABELS,
} from '../constants';
import type { SignalementSummary } from '../types';

interface LeafletMapProps {
  signalements?: SignalementSummary[];
  selectedId?: number | null;
  onSelectSignalement?: (id: number) => void;
  pickerPosition?: { lat: number; lng: number } | null;
  onPickLocation?: (lat: number, lng: number) => void;
  heightClass?: string;
}

export function LeafletMap({
  signalements = [],
  selectedId,
  onSelectSignalement,
  pickerPosition,
  onPickLocation,
  heightClass = 'h-[460px]',
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.CircleMarker | null>(null);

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

    if (onPickLocation) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onPickLocation(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      });
    }

    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      pickerMarkerRef.current = null;
    };
  }, []);

  // Update signalement markers
  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const s of signalements) {
      const color = STATUT_MARKER_HEX[s.statut] || '#334155';
      const isSelected = selectedId === s.id;
      const marker = L.circleMarker([s.latitude, s.longitude], {
        radius: isSelected ? 11 : 8,
        color: '#ffffff',
        weight: isSelected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.92,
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

      if (onSelectSignalement) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Voir le dossier';
        btn.className =
          'mt-1.5 px-2.5 py-1 rounded bg-[#2878C8] text-white text-xs font-bold hover:bg-[#1E62A8] cursor-pointer';
        btn.onclick = () => onSelectSignalement(s.id);
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
      marker.on('click', () => {
        if (onSelectSignalement) {
          onSelectSignalement(s.id);
        }
      });
      marker.addTo(group);
    }
  }, [signalements, selectedId, onSelectSignalement]);

  // Update picker marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.remove();
      pickerMarkerRef.current = null;
    }
    if (pickerPosition) {
      const marker = L.circleMarker([pickerPosition.lat, pickerPosition.lng], {
        radius: 10,
        color: '#ffffff',
        weight: 3,
        fillColor: '#dc2626',
        fillOpacity: 1,
      }).addTo(map);
      pickerMarkerRef.current = marker;
      map.panTo([pickerPosition.lat, pickerPosition.lng], { animate: true });
    }
  }, [pickerPosition]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl border border-border-subtle overflow-hidden bg-light-surface-variant ${heightClass}`}
    />
  );
}
