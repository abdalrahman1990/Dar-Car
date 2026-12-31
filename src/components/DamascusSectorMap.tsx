import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  Bike,
  Compass,
  Grid2x2,
  Map as MapIcon,
  Minus,
  Plus,
  RotateCcw,
  Truck,
} from 'lucide-react';
import { DAMASCUS_CENTER, sectorAreaKm2 } from '../lib/sectors.ts';
import type { WorkSector } from '../types/models.ts';

interface DamascusSectorMapProps {
  mode: 'customer' | 'admin';
  sectors: WorkSector[];
  selectedSectorId?: string | null;
  carLocation?: { lat: number; lng: number } | null;
  focusTarget?: { lat: number; lng: number; zoom?: number; key: number } | null;
  onMapClick?: (lat: number, lng: number) => void;
  onSelectSector?: (sectorId: string) => void;
  onMoveSectorCenter?: (sectorId: string, lat: number, lng: number) => void;
  heightClass?: string;
}

type ViewMode = 'schematic' | 'grid' | 'osm';

// Approximate equirectangular scale anchored at Damascus latitude
const REF_LAT = DAMASCUS_CENTER.lat;
const REF_LNG = DAMASCUS_CENTER.lng;
const KM_PER_DEG_LAT = 111.32;
const KM_PER_DEG_LNG = 111.32 * Math.cos((REF_LAT * Math.PI) / 180);

// SVG coordinate space (1 unit = 1/30 km => 600x420 covers ~20km x 14km)
const SVG_W = 600;
const SVG_H = 420;
const BASE_PX_PER_KM = 28;

function latLngToWorldKm(lat: number, lng: number): { x: number; y: number } {
  return {
    x: (lng - REF_LNG) * KM_PER_DEG_LNG,
    y: -(lat - REF_LAT) * KM_PER_DEG_LAT,
  };
}

function worldKmToLatLng(xKm: number, yKm: number): { lat: number; lng: number } {
  return {
    lat: Number((REF_LAT - yKm / KM_PER_DEG_LAT).toFixed(6)),
    lng: Number((REF_LNG + xKm / KM_PER_DEG_LNG).toFixed(6)),
  };
}

function shortSectorName(name: string): string {
  return name.replace(/^القطاع\s+\d+:\s*/, '').trim();
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildOsmSectorLabelIcon(sector: WorkSector, isSelected: boolean): L.DivIcon {
  const safeName = escapeHtml(shortSectorName(sector.name));
  const badgeBg = sector.active ? sector.colorHex : '#64748B';
  const ring = isSelected
    ? 'box-shadow:0 0 0 3px rgba(255,255,255,0.95),0 6px 16px rgba(15,33,48,0.28);transform:scale(1.06);'
    : 'box-shadow:0 3px 10px rgba(15,33,48,0.22);';
  return L.divIcon({
    className: 'dar-sector-label-icon',
    html: `<div style="display:inline-flex;flex-direction:column;align-items:center;gap:2px;direction:rtl;white-space:nowrap;cursor:pointer;">
      <span style="background:${badgeBg};color:#fff;font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;border:2px solid #fff;${ring}line-height:1.25;">${safeName}</span>
      <span style="background:rgba(255,255,255,0.94);color:#0F2130;font-size:10px;font-weight:600;padding:1px 6px;border-radius:999px;border:1px solid #CBD5E1;line-height:1.3;">${sector.radiusKm.toFixed(1)} كم · ${sector.vanCount} سيارة · ${sector.motoCount} دراجة</span>
    </div>`,
    iconSize: [148, 44],
    iconAnchor: [74, 22],
  });
}

function buildOsmCarPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'dar-car-pin-icon',
    html: `<div style="width:28px;height:28px;display:flex;align-items:center;justify-content:center;position:relative;">
      <span style="position:absolute;bottom:28px;background:#0D1B24;color:#fff;font-size:10px;font-weight:700;padding:2px 7px;border-radius:6px;white-space:nowrap;box-shadow:0 4px 10px rgba(13,27,36,0.3);direction:rtl;">موقع سيارتك</span>
      <div style="width:22px;height:22px;border-radius:999px;background:#0D5C75;border:3px solid #fff;box-shadow:0 4px 12px rgba(13,92,117,0.45);"></div>
    </div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

// Major Damascus geographic reference paths (approximate schematic overlays)
const QASIOUN_POINTS: [number, number][] = [
  [33.545, 36.225],
  [33.548, 36.255],
  [33.553, 36.282],
  [33.558, 36.312],
  [33.552, 36.338],
];

const BARADA_POINTS: [number, number][] = [
  [33.524, 36.215],
  [33.519, 36.24],
  [33.514, 36.265],
  [33.512, 36.288],
  [33.511, 36.318],
  [33.508, 36.352],
];

const RING_ROAD_POINTS: [number, number][] = [
  [33.475, 36.25],
  [33.472, 36.292],
  [33.485, 36.33],
  [33.518, 36.336],
  [33.544, 36.31],
  [33.544, 36.265],
  [33.526, 36.23],
  [33.495, 36.224],
  [33.475, 36.25],
];

function OsmStreetMapFallback({
  mode,
  sectors,
  selectedSectorId,
  carLocation,
  focusTarget,
  onMapClick,
  onSelectSector,
  onMoveSectorCenter,
  onSwitchToSchematic,
  heightClass,
}: Omit<DamascusSectorMapProps, 'heightClass'> & {
  onSwitchToSchematic: () => void;
  heightClass: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const sectorLayerRef = useRef<L.LayerGroup | null>(null);
  const carMarkerRef = useRef<L.Marker | null>(null);
  const [tileErrors, setTileErrors] = useState(0);

  const onMapClickRef = useRef(onMapClick);
  const onSelectSectorRef = useRef(onSelectSector);
  const onMoveSectorCenterRef = useRef(onMoveSectorCenter);
  onMapClickRef.current = onMapClick;
  onSelectSectorRef.current = onSelectSector;
  onMoveSectorCenterRef.current = onMoveSectorCenter;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [DAMASCUS_CENTER.lat, DAMASCUS_CENTER.lng],
      zoom: 12,
      minZoom: 10,
      maxZoom: 18,
      scrollWheelZoom: true,
    });

    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });
    tiles.on('tileerror', () => {
      setTileErrors((prev) => prev + 1);
    });
    tiles.addTo(map);

    const sectorLayer = L.layerGroup().addTo(map);
    sectorLayerRef.current = sectorLayer;
    mapRef.current = map;

    map.on('click', (ev: L.LeafletMouseEvent) => {
      onMapClickRef.current?.(ev.latlng.lat, ev.latlng.lng);
    });

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(el);
    window.setTimeout(() => map.invalidateSize(), 180);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      sectorLayerRef.current = null;
      carMarkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = sectorLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const visibleSectors = mode === 'customer' ? sectors.filter((s) => s.active) : sectors;

    for (const sector of visibleSectors) {
      const isSelected = selectedSectorId === sector.id;
      const strokeColor = sector.active ? sector.colorHex : '#64748B';

      const circle = L.circle([sector.centerLat, sector.centerLng], {
        radius: Math.max(500, sector.radiusKm * 1000),
        color: strokeColor,
        weight: isSelected ? 3 : 2,
        opacity: sector.active ? (isSelected ? 0.95 : 0.75) : 0.45,
        fillColor: strokeColor,
        fillOpacity: sector.active ? (isSelected ? 0.24 : 0.12) : 0.06,
        dashArray: sector.active ? undefined : '6 6',
      });
      circle.on('click', (ev: L.LeafletMouseEvent) => {
        if (mode === 'admin') {
          L.DomEvent.stopPropagation(ev);
          onSelectSectorRef.current?.(sector.id);
        } else {
          onMapClickRef.current?.(ev.latlng.lat, ev.latlng.lng);
        }
      });
      circle.addTo(layer);

      const marker = L.marker([sector.centerLat, sector.centerLng], {
        icon: buildOsmSectorLabelIcon(sector, isSelected),
        draggable: mode === 'admin' && isSelected,
        zIndexOffset: isSelected ? 500 : 100,
      });
      marker.on('click', (ev: L.LeafletMouseEvent) => {
        if (mode === 'admin') {
          L.DomEvent.stopPropagation(ev);
          onSelectSectorRef.current?.(sector.id);
        } else {
          onMapClickRef.current?.(ev.latlng.lat, ev.latlng.lng);
        }
      });
      if (mode === 'admin' && isSelected) {
        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onMoveSectorCenterRef.current?.(sector.id, pos.lat, pos.lng);
        });
      }
      marker.addTo(layer);
    }
  }, [sectors, selectedSectorId, mode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!carLocation) {
      if (carMarkerRef.current) {
        carMarkerRef.current.remove();
        carMarkerRef.current = null;
      }
      return;
    }
    if (!carMarkerRef.current) {
      const marker = L.marker([carLocation.lat, carLocation.lng], {
        icon: buildOsmCarPinIcon(),
        draggable: true,
        zIndexOffset: 900,
      }).addTo(map);
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onMapClickRef.current?.(pos.lat, pos.lng);
      });
      carMarkerRef.current = marker;
    } else {
      carMarkerRef.current.setLatLng([carLocation.lat, carLocation.lng]);
    }
  }, [carLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    map.flyTo([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? 14, { duration: 0.5 });
  }, [focusTarget]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-[#DCE6F0] bg-[#E5EEF6]">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      {tileErrors >= 3 && (
        <div className="absolute inset-x-3 bottom-3 z-[400] flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50/95 border border-amber-200 px-3 py-2 text-xs text-amber-900 shadow-sm">
          <span>يبدو أن صور الشوارع بطيئة أو محجوبة على شبكتك الحالية.</span>
          <button
            type="button"
            onClick={onSwitchToSchematic}
            className="px-2.5 py-1 rounded-lg bg-amber-900 text-white font-semibold cursor-pointer"
          >
            استخدم المخطط التفاعلي السريع
          </button>
        </div>
      )}
    </div>
  );
}

export function DamascusSectorMap({
  mode,
  sectors,
  selectedSectorId = null,
  carLocation = null,
  focusTarget = null,
  onMapClick,
  onSelectSector,
  onMoveSectorCenter,
  heightClass = 'h-[320px] sm:h-[360px]',
}: DamascusSectorMapProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('schematic');
  const [zoom, setZoom] = useState(1);
  const [panKm, setPanKm] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragState, setDragState] = useState<
    | { kind: 'car' }
    | { kind: 'sector'; sectorId: string }
    | null
  >(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');

  const svgRef = useRef<SVGSVGElement | null>(null);
  const visibleSectors = useMemo(
    () => (mode === 'customer' ? sectors.filter((s) => s.active) : sectors),
    [mode, sectors],
  );

  // Sync manual lat/lng inputs when carLocation changes (customer mode)
  useEffect(() => {
    if (carLocation) {
      setManualLat(carLocation.lat.toFixed(6));
      setManualLng(carLocation.lng.toFixed(6));
    }
  }, [carLocation]);

  // Center schematic view when focusTarget updates
  useEffect(() => {
    if (!focusTarget) return;
    const targetKm = latLngToWorldKm(focusTarget.lat, focusTarget.lng);
    setPanKm({ x: targetKm.x, y: targetKm.y });
    if (focusTarget.zoom && focusTarget.zoom >= 14.5) {
      setZoom(1.45);
    } else if (focusTarget.zoom && focusTarget.zoom >= 13) {
      setZoom(1.2);
    }
  }, [focusTarget]);

  const pxPerKm = BASE_PX_PER_KM * zoom;

  const toSvg = (lat: number, lng: number) => {
    const w = latLngToWorldKm(lat, lng);
    return {
      x: SVG_W / 2 + (w.x - panKm.x) * pxPerKm,
      y: SVG_H / 2 + (w.y - panKm.y) * pxPerKm,
    };
  };

  const clientToLatLng = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const svgX = ((clientX - rect.left) / rect.width) * SVG_W;
    const svgY = ((clientY - rect.top) / rect.height) * SVG_H;
    const worldX = panKm.x + (svgX - SVG_W / 2) / pxPerKm;
    const worldY = panKm.y + (svgY - SVG_H / 2) / pxPerKm;
    return worldKmToLatLng(worldX, worldY);
  };

  const buildPolyline = (coords: [number, number][]) =>
    coords
      .map(([lat, lng]) => {
        const pt = toSvg(lat, lng);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const handleSvgPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (dragState) return;
    const coords = clientToLatLng(e.clientX, e.clientY);
    if (!coords) return;
    onMapClick?.(coords.lat, coords.lng);
  };

  const handleSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    const coords = clientToLatLng(e.clientX, e.clientY);
    if (!coords) return;
    if (dragState.kind === 'car') {
      onMapClick?.(coords.lat, coords.lng);
    } else if (dragState.kind === 'sector') {
      onMoveSectorCenter?.(dragState.sectorId, coords.lat, coords.lng);
    }
  };

  const handleSvgPointerUp = () => {
    setDragState(null);
  };

  const resetView = () => {
    setZoom(1);
    setPanKm({ x: 0, y: 0 });
  };

  const applyManualCoords = () => {
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < 32 ||
      lat > 37 ||
      lng < 35 ||
      lng > 42
    ) {
      return;
    }
    onMapClick?.(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
    const km = latLngToWorldKm(lat, lng);
    setPanKm({ x: km.x, y: km.y });
  };

  const scaleBarKm = zoom >= 1.5 ? 1 : zoom >= 0.9 ? 2 : 3;
  const scaleBarPx = scaleBarKm * pxPerKm;

  return (
    <div className="space-y-2.5">
      {/* Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center p-1 rounded-xl bg-[#EEF4F9] border border-[#DCE6F0] gap-1">
          <button
            type="button"
            onClick={() => setViewMode('schematic')}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'schematic'
                ? 'bg-white text-[#0D5C75] shadow-xs'
                : 'text-[#4B6175] hover:text-[#0F2130]'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>المخطط التفاعلي</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-white text-[#0D5C75] shadow-xs'
                : 'text-[#4B6175] hover:text-[#0F2130]'
            }`}
          >
            <Grid2x2 className="w-3.5 h-3.5" />
            <span>قائمة الأحياء</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('osm')}
            className={`inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              viewMode === 'osm'
                ? 'bg-white text-[#0D5C75] shadow-xs'
                : 'text-[#4B6175] hover:text-[#0F2130]'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            <span>خريطة الشوارع</span>
          </button>
        </div>

        <span className="text-[11px] text-[#4B6175]">
          {viewMode === 'schematic'
            ? mode === 'admin'
              ? 'اضغط على القطاع لتحديده واسحب النقطة لتحريك مركزه'
              : 'انقر في أي مكان أو اسحب دبوس السيارة لتحديد موقعك'
            : viewMode === 'grid'
              ? 'اختر القطاع أو الحي بنقرة واحدة بدون الحاجة لتحريك الخريطة'
              : 'عرض شوارع دمشق عبر OpenStreetMap'}
        </span>
      </div>

      {/* Mode 1: Interactive Vector Damascus Sector Board (Guaranteed Instant & Reliable) */}
      {viewMode === 'schematic' && (
        <div className="relative rounded-2xl overflow-hidden border border-[#CBDCE9] bg-[#F2F7FB] select-none">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            preserveAspectRatio="xMidYMid slice"
            className={`w-full ${heightClass} block touch-none ${dragState ? 'cursor-grabbing' : 'cursor-crosshair'}`}
            onPointerDown={handleSvgPointerDown}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerLeave={handleSvgPointerUp}
            role="img"
            aria-label="مخطط قطاعات دمشق التفاعلي"
          >
            <defs>
              <pattern id="dar-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke="#DCE8F2"
                  strokeWidth="1"
                />
              </pattern>
            </defs>

            {/* Clean cartographic background grid */}
            <rect width={SVG_W} height={SVG_H} fill="url(#dar-grid)" />

            {/* Mount Qasioun contour hint */}
            <polyline
              points={buildPolyline(QASIOUN_POINTS)}
              fill="none"
              stroke="#C5B89E"
              strokeWidth="10"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.35"
            />
            <text
              x={toSvg(33.556, 36.286).x}
              y={toSvg(33.556, 36.286).y}
              textAnchor="middle"
              fill="#7A6D53"
              fontSize="11"
              fontWeight="700"
              opacity="0.85"
            >
              جبل قاسيون
            </text>

            {/* Barada River axis */}
            <polyline
              points={buildPolyline(BARADA_POINTS)}
              fill="none"
              stroke="#7CC4E0"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.65"
            />

            {/* Damascus Ring Road schematic loop */}
            <polyline
              points={buildPolyline(RING_ROAD_POINTS)}
              fill="none"
              stroke="#94A3B8"
              strokeWidth="2"
              strokeDasharray="6 5"
              opacity="0.55"
            />

            {/* Sector coverage circles */}
            {visibleSectors.map((sector) => {
              const center = toSvg(sector.centerLat, sector.centerLng);
              const rPx = Math.max(18, sector.radiusKm * pxPerKm);
              const isSelected = selectedSectorId === sector.id;
              const stroke = sector.active ? sector.colorHex : '#64748B';
              return (
                <g key={sector.id}>
                  <circle
                    cx={center.x}
                    cy={center.y}
                    r={rPx}
                    fill={stroke}
                    fillOpacity={sector.active ? (isSelected ? 0.24 : 0.12) : 0.06}
                    stroke={stroke}
                    strokeWidth={isSelected ? 3 : 2}
                    strokeDasharray={sector.active ? undefined : '6 5'}
                    className="cursor-pointer transition-opacity"
                    onPointerDown={(ev) => {
                      if (mode === 'admin') {
                        ev.stopPropagation();
                        onSelectSector?.(sector.id);
                      }
                    }}
                  />
                </g>
              );
            })}

            {/* Sector badges & draggable center pins (drawn above circles for crisp readability) */}
            {visibleSectors.map((sector) => {
              const center = toSvg(sector.centerLat, sector.centerLng);
              const isSelected = selectedSectorId === sector.id;
              const badgeColor = sector.active ? sector.colorHex : '#64748B';
              const label = shortSectorName(sector.name);
              const pillW = Math.max(92, Math.min(176, label.length * 6.8 + 26));
              const canDragCenter = mode === 'admin' && isSelected;

              return (
                <g
                  key={`label-${sector.id}`}
                  transform={`translate(${center.x}, ${center.y})`}
                  className={canDragCenter ? 'cursor-grab' : 'cursor-pointer'}
                  onPointerDown={(ev) => {
                    ev.stopPropagation();
                    if (mode === 'admin') {
                      onSelectSector?.(sector.id);
                      if (isSelected) {
                        ev.currentTarget.ownerSVGElement?.setPointerCapture?.(ev.pointerId);
                        setDragState({ kind: 'sector', sectorId: sector.id });
                      }
                    } else {
                      onMapClick?.(sector.centerLat, sector.centerLng);
                    }
                  }}
                >
                  {/* Selection pulse ring */}
                  {isSelected && (
                    <circle r="13" fill={badgeColor} opacity="0.2" />
                  )}
                  <circle
                    r="6"
                    fill={badgeColor}
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  {/* Sector name pill */}
                  <g transform="translate(0, -28)">
                    <rect
                      x={-pillW / 2}
                      y={0}
                      width={pillW}
                      height="21"
                      rx="10.5"
                      fill={badgeColor}
                      stroke="#FFFFFF"
                      strokeWidth={isSelected ? 2.5 : 1.5}
                    />
                    <text
                      x="0"
                      y="14"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="10.5"
                      fontWeight="700"
                    >
                      {label}
                    </text>
                  </g>
                  {/* Capacity micro-badge */}
                  <g transform="translate(0, 11)">
                    <rect
                      x="-48"
                      y="0"
                      width="96"
                      height="16"
                      rx="8"
                      fill="rgba(255,255,255,0.95)"
                      stroke="#CBD5E1"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="11"
                      textAnchor="middle"
                      fill="#0F2130"
                      fontSize="9.2"
                      fontWeight="600"
                    >
                      {sector.radiusKm.toFixed(1)} كم · {sector.vanCount} س · {sector.motoCount} د
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Draggable Customer Car Pin */}
            {carLocation && (() => {
              const carPt = toSvg(carLocation.lat, carLocation.lng);
              return (
                <g
                  transform={`translate(${carPt.x}, ${carPt.y})`}
                  className="cursor-grab"
                  onPointerDown={(ev) => {
                    ev.stopPropagation();
                    ev.currentTarget.ownerSVGElement?.setPointerCapture?.(ev.pointerId);
                    setDragState({ kind: 'car' });
                  }}
                >
                  <circle r="18" fill="#0D5C75" opacity="0.18" />
                  <circle r="9" fill="#0D5C75" stroke="#FFFFFF" strokeWidth="3" />
                  <circle r="3" fill="#FFFFFF" />
                  <g transform="translate(0, -34)">
                    <rect
                      x="-38"
                      y="0"
                      width="76"
                      height="21"
                      rx="7"
                      fill="#0D1B24"
                    />
                    <text
                      x="0"
                      y="14"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="10"
                      fontWeight="700"
                    >
                      موقع سيارتك
                    </text>
                  </g>
                </g>
              );
            })()}
          </svg>

          {/* Zoom & Reset Controls */}
          <div className="absolute top-3 end-3 flex flex-col gap-1.5 z-10">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.4, Number((z + 0.25).toFixed(2))))}
              aria-label="تكبير الخريطة"
              className="w-8 h-8 rounded-lg bg-white/95 border border-[#CBD5E1] text-[#0F2130] flex items-center justify-center shadow-xs hover:bg-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.25).toFixed(2))))}
              aria-label="تصغير الخريطة"
              className="w-8 h-8 rounded-lg bg-white/95 border border-[#CBD5E1] text-[#0F2130] flex items-center justify-center shadow-xs hover:bg-white cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={resetView}
              aria-label="إعادة تمركز الخريطة"
              title="إعادة التمركز"
              className="w-8 h-8 rounded-lg bg-white/95 border border-[#CBD5E1] text-[#0F2130] flex items-center justify-center shadow-xs hover:bg-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Scale Bar & Legend */}
          <div className="absolute bottom-2.5 start-3 flex items-center gap-3 rounded-lg bg-white/90 border border-[#DCE6F0] px-2.5 py-1 text-[10px] font-semibold text-[#334A5E] pointer-events-none">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-1.5 rounded-full bg-[#0D5C75]"
                style={{ width: `${Math.max(24, Math.min(84, scaleBarPx))}px` }}
              />
              <span className="tabular-nums">{scaleBarKm} كم</span>
            </span>
            <span className="text-[#94A3B8]">|</span>
            <span>س = سيارة بخار · د = دراجة</span>
          </div>

          <div className="absolute bottom-2.5 end-3 rounded-lg bg-white/90 border border-[#DCE6F0] px-2 py-1 text-[10px] font-bold text-[#0F2130] pointer-events-none">
            دمشق · النطاق التغطوي
          </div>
        </div>
      )}

      {/* Mode 2: 1-Tap Neighborhood & Sector Cards Grid (No map interaction needed) */}
      {viewMode === 'grid' && (
        <div className="space-y-3 rounded-2xl border border-[#DCE6F0] bg-[#F8FBFE] p-3.5 sm:p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {visibleSectors.map((sector) => {
              const isSelected = selectedSectorId === sector.id;
              const hoods = sector.neighborhoods
                .split(/[,،]/)
                .map((h) => h.trim())
                .filter(Boolean);
              return (
                <div
                  key={sector.id}
                  onClick={() => {
                    if (mode === 'admin') {
                      onSelectSector?.(sector.id);
                    } else {
                      onMapClick?.(sector.centerLat, sector.centerLng);
                    }
                  }}
                  className={`rounded-xl border p-3.5 transition-all cursor-pointer space-y-2.5 ${
                    isSelected
                      ? 'bg-white border-[#0D5C75] ring-2 ring-[#0D5C75]/20 shadow-xs'
                      : 'bg-white/90 border-[#DCE6F0] hover:border-[#0D5C75]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: sector.active ? sector.colorHex : '#94A3B8' }}
                      />
                      <p className="text-xs font-bold text-[#0F2130] truncate">{sector.name}</p>
                    </div>
                    <span className="text-[10px] font-semibold text-[#4B6175] shrink-0 tabular-nums">
                      {sector.radiusKm.toFixed(1)} كم ({sectorAreaKm2(sector.radiusKm).toFixed(0)} كم²)
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#92400E] font-semibold">
                      <Truck className="w-3 h-3" />
                      {sector.vanCount} سيارة بخار
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E0F2FE] text-[#0369A1] font-semibold">
                      <Bike className="w-3 h-3" />
                      {sector.motoCount} دراجة نارية
                    </span>
                  </div>

                  {hoods.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {hoods.map((hood, idx) => (
                        <button
                          key={hood}
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            if (mode === 'admin') {
                              onSelectSector?.(sector.id);
                              return;
                            }
                            // Deterministic light offset inside the sector radius for distinct pin feedback
                            const angle = (idx * 2.1) % (Math.PI * 2);
                            const distKm = Math.min(sector.radiusKm * 0.35, 0.45);
                            const offsetLat = (Math.sin(angle) * distKm) / KM_PER_DEG_LAT;
                            const offsetLng = (Math.cos(angle) * distKm) / KM_PER_DEG_LNG;
                            onMapClick?.(
                              Number((sector.centerLat + offsetLat).toFixed(6)),
                              Number((sector.centerLng + offsetLng).toFixed(6)),
                            );
                          }}
                          className="px-2 py-1 rounded-lg bg-[#EEF4F9] hover:bg-[#DFF0F5] text-[#0F2130] hover:text-[#0D5C75] text-[11px] font-medium cursor-pointer transition-colors"
                        >
                          {hood}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {mode === 'customer' && (
            <div className="pt-2 border-t border-[#DCE6F0] flex flex-wrap items-end gap-2">
              <label className="flex-1 min-w-[120px]">
                <span className="block text-[10px] font-semibold text-[#4B6175] mb-1">خط العرض (Latitude)</span>
                <input
                  type="number"
                  step="any"
                  dir="ltr"
                  placeholder="33.5138"
                  value={manualLat}
                  onChange={(e) => setManualLat(e.target.value)}
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE6F0] bg-white text-xs font-mono text-[#0F2130]"
                />
              </label>
              <label className="flex-1 min-w-[120px]">
                <span className="block text-[10px] font-semibold text-[#4B6175] mb-1">خط الطول (Longitude)</span>
                <input
                  type="number"
                  step="any"
                  dir="ltr"
                  placeholder="36.2765"
                  value={manualLng}
                  onChange={(e) => setManualLng(e.target.value)}
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DCE6F0] bg-white text-xs font-mono text-[#0F2130]"
                />
              </label>
              <button
                type="button"
                onClick={applyManualCoords}
                className="min-h-[36px] px-3.5 rounded-lg bg-[#0D5C75] text-white text-xs font-semibold hover:bg-[#094659] cursor-pointer"
              >
                اعتماد الإحداثيات
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mode 3: Optional OpenStreetMap Street Tiles (with ResizeObserver + auto error fallback) */}
      {viewMode === 'osm' && (
        <OsmStreetMapFallback
          mode={mode}
          sectors={sectors}
          selectedSectorId={selectedSectorId}
          carLocation={carLocation}
          focusTarget={focusTarget}
          onMapClick={onMapClick}
          onSelectSector={onSelectSector}
          onMoveSectorCenter={onMoveSectorCenter}
          onSwitchToSchematic={() => setViewMode('schematic')}
          heightClass={heightClass}
        />
      )}
    </div>
  );
}
