import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  DISTRICT_COORDS,
  isAppOffline,
  maskSmallCount,
  type DistrictSummaryDto,
  type OutbreakCluster,
} from '@/api/adminApi';

const SVG_NODES = [
  { key: 'Amravati', name: 'Amravati (Melghat)', x: 115, y: 78 },
  { key: 'Wardha', name: 'Wardha', x: 255, y: 155 },
  { key: 'Nagpur rural', name: 'Nagpur rural', x: 325, y: 105 },
  { key: 'Chandrapur', name: 'Chandrapur', x: 335, y: 235 },
  { key: 'Gadchiroli', name: 'Gadchiroli', x: 430, y: 205 },
];

export function DistrictLeafletMap({
  districts,
  clusters,
  selectedDistrict,
  onSelectDistrict,
}: {
  districts: DistrictSummaryDto[];
  clusters: OutbreakCluster[];
  selectedDistrict?: string | null;
  onSelectDistrict?: (district: string) => void;
}) {
  const { t } = useTranslation();
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [tileFailed, setTileFailed] = useState(() => isAppOffline());

  useEffect(() => {
    const syncOnline = () => {
      if (isAppOffline()) setTileFailed(true);
    };
    window.addEventListener('offline', syncOnline);
    window.addEventListener('sicklesathi:sim-offline', syncOnline);
    return () => {
      window.removeEventListener('offline', syncOnline);
      window.removeEventListener('sicklesathi:sim-offline', syncOnline);
    };
  }, []);

  useEffect(() => {
    if (tileFailed || !mapDivRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(mapDivRef.current, {
      center: [20.75, 78.65],
      zoom: 7,
      scrollWheelZoom: false,
      attributionControl: true,
    });
    mapRef.current = map;

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 13,
      attribution: '&copy; OpenStreetMap contributors',
    });

    let errCount = 0;
    tileLayer.on('tileerror', () => {
      errCount += 1;
      if (errCount >= 3) {
        setTileFailed(true);
      }
    });
    tileLayer.addTo(map);

    // Plot districts
    Object.entries(DISTRICT_COORDS).forEach(([key, coord]) => {
      const stats = districts.find((d) => d.district.toLowerCase() === key.toLowerCase());
      const cluster = clusters.find((c) => c.district.toLowerCase() === key.toLowerCase());
      const isAlert = Boolean(cluster);
      const isSelected = selectedDistrict?.toLowerCase() === key.toLowerCase();

      const marker = L.circleMarker([coord.lat, coord.lon], {
        radius: isAlert ? 14 : isSelected ? 12 : 9,
        color: isAlert ? '#B91C1C' : '#0F766E',
        weight: isSelected ? 3.5 : 2,
        fillColor: isAlert ? '#C8102E' : '#0F766E',
        fillOpacity: isAlert ? 0.42 : 0.25,
      }).addTo(map);

      const popupLines = [
        `<strong>${coord.label}</strong>`,
        stats ? `Patients: ${maskSmallCount(stats.patients)} · High-risk: ${maskSmallCount(stats.highRisk)}` : 'District node',
        cluster ? `<span style="color:#B91C1C;font-weight:700;">Signal: ${cluster.caseCount} ${cluster.symptomGroup} cases (${cluster.windowHours}h)</span>` : '',
      ].filter(Boolean);

      marker.bindPopup(popupLines.join('<br/>'));
      marker.on('click', () => onSelectDistrict?.(key));
    });

    // Plot exact cluster centroids
    clusters.forEach((c) => {
      if (!c.centroidLat || !c.centroidLon) return;
      L.circle([c.centroidLat, c.centroidLon], {
        radius: (c.radiusKm || 10) * 1000,
        color: '#C8102E',
        weight: 1.5,
        dashArray: '4 4',
        fillColor: '#C8102E',
        fillOpacity: 0.12,
      }).addTo(map);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [tileFailed, districts, clusters, selectedDistrict, onSelectDistrict]);

  if (tileFailed) {
    return (
      <div className="space-y-2.5">
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] px-3 py-2 text-xs font-semibold"
          style={{
            backgroundColor: 'var(--doc-bg)',
            border: '1px solid var(--doc-border)',
            color: 'var(--doc-text-secondary)',
          }}
        >
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('adminPortal.mapFallbackNotice', 'Offline-safe Vidarbha grid (map tiles unavailable).')}
          </span>
          {!isAppOffline() && (
            <button
              type="button"
              onClick={() => setTileFailed(false)}
              className="underline font-bold"
              style={{ color: 'var(--doc-primary)' }}
            >
              {t('adminPortal.tryMapTiles', 'Retry Leaflet map')}
            </button>
          )}
        </div>

        <div
          className="rounded-[12px] p-3 overflow-hidden"
          style={{ backgroundColor: 'var(--doc-tint)', border: '1px solid var(--doc-border)' }}
        >
          <svg
            viewBox="0 0 540 290"
            className="w-full h-auto"
            role="img"
            aria-label={t('adminPortal.mapFallbackNotice', 'Offline-safe Vidarbha district grid')}
          >
            {[60, 120, 180, 240].map((y) => (
              <line key={`h-${y}`} x1="0" y1={y} x2="540" y2={y} stroke="#CBD5E1" strokeDasharray="4 4" />
            ))}
            {[100, 200, 300, 400].map((x) => (
              <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="290" stroke="#CBD5E1" strokeDasharray="4 4" />
            ))}
            <polyline
              points="115,78 255,155 325,105 335,235 430,205"
              fill="none"
              stroke="#94A3B8"
              strokeWidth="2"
            />
            {SVG_NODES.map((node) => {
              const hit = clusters.find((c) => c.district.toLowerCase() === node.key.toLowerCase());
              const stats = districts.find((d) => d.district.toLowerCase() === node.key.toLowerCase());
              const isSelected = selectedDistrict?.toLowerCase() === node.key.toLowerCase();
              const nodeColor = hit ? '#C8102E' : '#0F766E';
              return (
                <g
                  key={node.key}
                  className="cursor-pointer"
                  onClick={() => onSelectDistrict?.(node.key)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') onSelectDistrict?.(node.key);
                  }}
                >
                  {hit && (
                    <circle cx={node.x} cy={node.y} r="24" fill="#FEE2E2" stroke="#C8102E" strokeOpacity="0.45" />
                  )}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={hit ? 10 : isSelected ? 9 : 7}
                    fill={nodeColor}
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  <text
                    x={node.x}
                    y={node.y + (hit ? 36 : 23)}
                    textAnchor="middle"
                    fill="#1E293B"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {node.name}
                  </text>
                  <text
                    x={node.x}
                    y={node.y - 15}
                    textAnchor="middle"
                    fill={nodeColor}
                    fontSize="10"
                    fontWeight="700"
                  >
                    {hit
                      ? `${hit.caseCount} ${t('adminWs.casesWord', 'cases')}`
                      : stats
                      ? `${maskSmallCount(stats.patients)} pts`
                      : ''}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        ref={mapDivRef}
        className="w-full h-[340px] rounded-[12px] overflow-hidden z-0"
        style={{ border: '1.5px solid var(--doc-border)' }}
      />
      <p className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--doc-text-secondary)' }}>
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--doc-primary)' }} aria-hidden="true" />
          {t('adminPortal.mapCoordsNote', 'Illustrative village-centroid coordinates. Surveillance signals are not confirmed outbreaks.')}
        </span>
        <button
          type="button"
          onClick={() => setTileFailed(true)}
          className="underline font-semibold whitespace-nowrap"
          style={{ color: 'var(--doc-primary)' }}
        >
          {t('adminPortal.switchOfflineGrid', 'Grid view')}
        </button>
      </p>
    </div>
  );
}
