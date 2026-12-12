import { useEffect, useRef, useState } from 'react';
import {
  AttributionControl,
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { AREA } from '../config/area';
import { t } from '../i18n/id';
import { activeObstacle } from '../lib/routing/cost';
import { feasibilityStatus } from '../lib/segments';
import type {
  Feasibility,
  LatLng,
  Poi,
  RouteResult,
  SegmentBase,
  WheelchairProfile,
} from '../types';
import { FeasibilityBadge } from './FeasibilityBadge';

setWorkerUrl(maplibreWorkerUrl);

type GeoFeature = {
  type: 'Feature';
  geometry:
    | { type: 'Point'; coordinates: [number, number] }
    | { type: 'LineString'; coordinates: [number, number][] };
  properties: Record<string, string | number>;
};

type GeoFeatureCollection = {
  type: 'FeatureCollection';
  features: GeoFeature[];
};

export interface HeatmapPoint {
  lat: number;
  lng: number;
  weight: number;
}

export interface PovCamera {
  lat: number;
  lng: number;
  bearing: number;
}

type BaseLayerMode = 'standard' | 'satellite';

interface Props {
  segments: SegmentBase[];
  pois?: Poi[];
  profile: WheelchairProfile;
  now: number;
  selectedSegmentId?: string | null;
  activeRoute?: RouteResult | null;
  origin?: LatLng | null;
  destination?: LatLng | null;
  heatmapPoints?: HeatmapPoint[];
  pickMode?: boolean;
  showLayerControl?: boolean;
  drawerOpen?: boolean;
  focusPoint?: LatLng | null;
  povCamera?: PovCamera | null;
  onSegmentClick?: (segmentId: string) => void;
  onPoiClick?: (poi: Poi) => void;
  onMapClick?: (point: LatLng) => void;
  ariaLabel: string;
  heightClass?: string;
}

const LINE_COLORS: Record<Feasibility, string> = {
  ok: '#15803D',
  difficult: '#EA580C',
  impassable: '#DC2626',
  unknown: '#71717A',
};

const LEGEND_STATUSES: Feasibility[] = ['ok', 'difficult', 'impassable', 'unknown'];

function segmentsToGeoJson(
  segments: SegmentBase[],
  profile: WheelchairProfile,
  now: number,
  selectedId?: string | null,
): GeoFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: segments.map((s) => {
      const status = feasibilityStatus(s, profile, now);
      return {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: s.coordinates },
        properties: {
          id: s.id,
          status,
          color: LINE_COLORS[status],
          selected: s.id === selectedId ? 1 : 0,
        },
      };
    }),
  };
}

function routeToGeoJson(route?: RouteResult | null): GeoFeatureCollection {
  if (!route || route.coordinates.length < 2) {
    return { type: 'FeatureCollection', features: [] };
  }
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: route.coordinates },
        properties: { id: route.id },
      },
    ],
  };
}

function heatmapToGeoJson(points?: HeatmapPoint[]): GeoFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: (points ?? []).map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.lng, p.lat] },
      properties: { weight: p.weight },
    })),
  };
}

function shortPoiLabel(poi: Poi): string {
  return poi.name
    .replace(/\s*\(Titik [AB]\)/i, '')
    .replace(/\s*\(simulasi\)/i, '')
    .trim();
}

function createPoiMarkerEl(poi: Poi, onClick?: (p: Poi) => void): HTMLElement {
  const isMain = poi.category === 'destination';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'flex items-center gap-1.5 cursor-pointer select-none focus:outline-none';
  btn.title = `${poi.name} (${t.poiCategory[poi.category]})`;
  btn.setAttribute('aria-label', poi.name);

  const dot = document.createElement('span');
  dot.className = isMain
    ? 'inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-white bg-[#18181B] shadow'
    : 'inline-block h-3 w-3 shrink-0 rounded-full border-2 border-white bg-[#0F5C52] shadow';
  btn.appendChild(dot);

  if (isMain) {
    const label = document.createElement('span');
    label.textContent = shortPoiLabel(poi);
    label.className =
      poi.id === 'poi-a'
        ? 'rounded-md border border-[#0F5C52] bg-[#0F5C52] px-2 py-0.5 text-xs font-semibold text-white shadow'
        : 'rounded-md border border-[#D4D2CC] bg-white/95 px-2 py-0.5 text-xs font-semibold text-[#18181B] shadow-sm hover:border-[#0F5C52]';
    btn.appendChild(label);
  }

  if (onClick) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick(poi);
    });
  }
  return btn;
}

function createEndpointEl(letter: 'A' | 'B'): HTMLElement {
  const el = document.createElement('div');
  el.textContent = letter;
  el.className =
    letter === 'A'
      ? 'flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#0F5C52] text-xs font-bold text-white shadow-md'
      : 'flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#18181B] text-xs font-bold text-white shadow-md';
  return el;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

export function MapView({
  segments,
  pois = [],
  profile,
  now,
  selectedSegmentId,
  activeRoute,
  origin,
  destination,
  heatmapPoints,
  pickMode = false,
  showLayerControl = false,
  drawerOpen = false,
  focusPoint,
  povCamera = null,
  onSegmentClick,
  onPoiClick,
  onMapClick,
  ariaLabel,
  heightClass = 'h-full w-full',
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const readyRef = useRef(false);
  const poiMarkersRef = useRef<Marker[]>([]);
  const endpointMarkersRef = useRef<Marker[]>([]);
  const hoverPopupRef = useRef<Popup | null>(null);

  const onSegmentClickRef = useRef(onSegmentClick);
  const onPoiClickRef = useRef(onPoiClick);
  const onMapClickRef = useRef(onMapClick);
  const pickModeRef = useRef(pickMode);
  const segmentsRef = useRef(segments);
  const profileRef = useRef(profile);
  const nowRef = useRef(now);

  onSegmentClickRef.current = onSegmentClick;
  onPoiClickRef.current = onPoiClick;
  onMapClickRef.current = onMapClick;
  pickModeRef.current = pickMode;
  segmentsRef.current = segments;
  profileRef.current = profile;
  nowRef.current = now;

  const [mapError, setMapError] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const [baseLayer, setBaseLayer] = useState<BaseLayerMode>('standard');
  const [showAccessOverlay, setShowAccessOverlay] = useState(true);
  const [showLegend, setShowLegend] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let map: MapLibreMap;
    try {
      map = new MapLibreMap({
        container: el,
        center: [AREA.center.lng, AREA.center.lat],
        zoom: AREA.zoom,
        attributionControl: false,
        style: {
          version: 8,
          sources: {
            osm: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              maxzoom: 19,
              attribution: '© OpenStreetMap contributors',
            },
            satellite: {
              type: 'raster',
              tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
              ],
              tileSize: 256,
              attribution: 'Tiles © Esri',
            },
          },
          layers: [
            {
              id: 'ground',
              type: 'background',
              paint: { 'background-color': '#F2F0EB' },
            },
            {
              id: 'osm-tiles',
              type: 'raster',
              source: 'osm',
              paint: { 'raster-opacity': 0.96, 'raster-saturation': -0.1 },
            },
            {
              id: 'satellite-tiles',
              type: 'raster',
              source: 'satellite',
              layout: { visibility: 'none' },
              paint: { 'raster-opacity': 0.96 },
            },
          ],
        },
      });
    } catch {
      setMapError(true);
      return;
    }

    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(
      new AttributionControl({
        compact: true,
        customAttribution: '© OpenStreetMap contributors',
      }),
      'bottom-right',
    );

    const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 12 });
    hoverPopupRef.current = popup;

    map.on('error', (ev) => {
      if ('sourceId' in ev && (ev as { sourceId?: string }).sourceId === 'osm') {
        setTilesFailed(true);
      }
    });

    map.on('load', () => {
      map.addSource('segments', {
        type: 'geojson',
        data: segmentsToGeoJson(segments, profile, now, selectedSegmentId),
      });
      map.addSource('route', {
        type: 'geojson',
        data: routeToGeoJson(activeRoute),
      });
      map.addSource('heatmap', {
        type: 'geojson',
        data: heatmapToGeoJson(heatmapPoints),
      });

      map.addLayer({
        id: 'segments-hit',
        type: 'line',
        source: 'segments',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-width': 20, 'line-opacity': 0 },
      });

      map.addLayer({
        id: 'segments-casing',
        type: 'line',
        source: 'segments',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#FFFFFF',
          'line-width': ['case', ['==', ['get', 'selected'], 1], 9, 6],
          'line-opacity': 0.85,
        },
      });

      // Normal accessible/difficult/unknown road segments
      map.addLayer({
        id: 'segments-line',
        type: 'line',
        source: 'segments',
        filter: ['!=', ['get', 'status'], 'impassable'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['==', ['get', 'selected'], 1], 6, 3.6],
          'line-opacity': 0.88,
        },
      });

      // Impassable / stairs segments shown as crisp red dashed line (like Image 3)
      map.addLayer({
        id: 'segments-impassable',
        type: 'line',
        source: 'segments',
        filter: ['==', ['get', 'status'], 'impassable'],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#DC2626',
          'line-width': 4,
          'line-dasharray': [2.2, 2],
          'line-opacity': 0.92,
        },
      });

      map.addLayer({
        id: 'heatmap-layer',
        type: 'heatmap',
        source: 'heatmap',
        paint: {
          'heatmap-weight': ['get', 'weight'],
          'heatmap-intensity': 1.1,
          'heatmap-radius': 34,
          'heatmap-opacity': 0.72,
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0,
            'rgba(234,88,12,0)',
            0.35,
            'rgba(251,146,60,0.55)',
            0.7,
            'rgba(234,88,12,0.8)',
            1,
            'rgba(185,28,28,0.9)',
          ],
        },
      });

      // Selected active route (prominent teal with white casing)
      map.addLayer({
        id: 'route-casing',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#FFFFFF', 'line-width': 11.5 },
      });

      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#0F5C52', 'line-width': 7 },
      });

      if (segmentsRef.current.length > 0) {
        const bounds = new LngLatBounds();
        for (const s of segmentsRef.current) {
          for (const c of s.coordinates) bounds.extend(c);
        }
        map.fitBounds(bounds, { padding: { top: 80, bottom: 72, left: 60, right: 60 }, maxZoom: 17, duration: 0 });
      }

      map.on('mousemove', 'segments-hit', (e) => {
        if (pickModeRef.current) return;
        const feat = e.features?.[0];
        const segId = feat?.properties?.id;
        if (typeof segId !== 'string') return;
        const seg = segmentsRef.current.find((s) => s.id === segId);
        if (!seg) return;

        if (onSegmentClickRef.current) {
          map.getCanvas().style.cursor = 'pointer';
        }
        const st = feasibilityStatus(seg, profileRef.current, nowRef.current);
        const badge = t.feasibility[st];
        const obs = activeObstacle(seg, nowRef.current);
        const slopeStr = seg.slopePct !== null ? t.units.percent(seg.slopePct) : t.segment.unknownValue;
        const widthStr = seg.widthCm !== null ? t.units.cm(seg.widthCm) : t.segment.unknownValue;

        const html = `<div style="font-family:'IBM Plex Sans',system-ui,sans-serif;font-size:12px;color:#18181B;line-height:1.4">
          <div style="font-weight:700">${escapeHtml(seg.id)} · ${escapeHtml(badge.icon)} ${escapeHtml(badge.text)}</div>
          <div style="color:#52525B;margin-top:2px">Kemiringan: ${escapeHtml(slopeStr)} · Lebar: ${escapeHtml(widthStr)}</div>
          <div style="color:#52525B">Permukaan: ${escapeHtml(t.surface[seg.surface])}${obs !== 'none' ? ` · ${escapeHtml(t.obstacle[obs])}` : ''}</div>
        </div>`;
        popup.setLngLat(e.lngLat).setHTML(html).addTo(map);
      });

      map.on('mouseleave', 'segments-hit', () => {
        map.getCanvas().style.cursor = pickModeRef.current ? 'crosshair' : '';
        popup.remove();
      });

      map.on('click', (e) => {
        if (pickModeRef.current && onMapClickRef.current) {
          onMapClickRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
          return;
        }
        if (onSegmentClickRef.current) {
          const hit = map.queryRenderedFeatures(e.point, { layers: ['segments-hit'] })[0];
          const segId = hit?.properties?.id;
          if (typeof segId === 'string') {
            onSegmentClickRef.current(segId);
            return;
          }
        }
        if (onMapClickRef.current) {
          onMapClickRef.current({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        }
      });

      readyRef.current = true;
      setMapReady(true);
    });

    mapRef.current = map;
    return () => {
      readyRef.current = false;
      popup.remove();
      for (const m of poiMarkersRef.current) m.remove();
      for (const m of endpointMarkersRef.current) m.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync base layer visibility (Standard OSM vs Satellite)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    map.setLayoutProperty('osm-tiles', 'visibility', baseLayer === 'standard' ? 'visible' : 'none');
    map.setLayoutProperty('satellite-tiles', 'visibility', baseLayer === 'satellite' ? 'visible' : 'none');
  }, [baseLayer, mapReady]);

  // Sync accessibility overlay visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const vis = showAccessOverlay ? 'visible' : 'none';
    for (const id of ['segments-casing', 'segments-line', 'segments-impassable']) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
    }
  }, [showAccessOverlay, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    (map.getSource('segments') as GeoJSONSource | undefined)?.setData(
      segmentsToGeoJson(segments, profile, now, selectedSegmentId),
    );
  }, [segments, profile, now, selectedSegmentId, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    (map.getSource('route') as GeoJSONSource | undefined)?.setData(routeToGeoJson(activeRoute));
    // Dim non-route segments slightly when an active route is displayed so the route pops cleanly.
    if (map.getLayer('segments-line')) {
      map.setPaintProperty('segments-line', 'line-opacity', activeRoute ? 0.45 : 0.88);
    }
  }, [activeRoute, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    (map.getSource('heatmap') as GeoJSONSource | undefined)?.setData(heatmapToGeoJson(heatmapPoints));
  }, [heatmapPoints, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current || !focusPoint || povCamera) return;
    map.easeTo({ center: [focusPoint.lng, focusPoint.lat], zoom: 17, duration: 400 });
  }, [focusPoint, povCamera, mapReady]);

  // Smoothly transition into / out of First-Person POV camera mode
  const wasPovRef = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    if (povCamera) {
      wasPovRef.current = true;
      map.easeTo({
        center: [povCamera.lng, povCamera.lat],
        zoom: 18.8,
        pitch: 76,
        bearing: povCamera.bearing,
        duration: 450,
      });
    } else if (wasPovRef.current) {
      wasPovRef.current = false;
      map.easeTo({
        pitch: 0,
        bearing: 0,
        zoom: AREA.zoom,
        duration: 450,
      });
    }
  }, [povCamera, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    for (const m of poiMarkersRef.current) m.remove();
    poiMarkersRef.current = pois.map((poi) =>
      new Marker({ element: createPoiMarkerEl(poi, onPoiClickRef.current), anchor: 'left' })
        .setLngLat([poi.lng, poi.lat])
        .addTo(map),
    );
  }, [pois, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    for (const m of endpointMarkersRef.current) m.remove();
    const next: Marker[] = [];
    if (origin) {
      next.push(
        new Marker({ element: createEndpointEl('A'), anchor: 'center' })
          .setLngLat([origin.lng, origin.lat])
          .addTo(map),
      );
    }
    if (destination) {
      next.push(
        new Marker({ element: createEndpointEl('B'), anchor: 'center' })
          .setLngLat([destination.lng, destination.lat])
          .addTo(map),
      );
    }
    endpointMarkersRef.current = next;
  }, [origin, destination, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    map.getCanvas().style.cursor = pickMode ? 'crosshair' : '';
  }, [pickMode, mapReady]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    if (segmentsRef.current.length > 0) {
      const bounds = new LngLatBounds();
      for (const s of segmentsRef.current) {
        for (const c of s.coordinates) bounds.extend(c);
      }
      map.fitBounds(bounds, { padding: { top: 80, bottom: 72, left: 60, right: 60 }, maxZoom: 17, duration: 350 });
    } else {
      map.easeTo({ center: [AREA.center.lng, AREA.center.lat], zoom: AREA.zoom, duration: 350 });
    }
  };

  if (mapError) {
    return (
      <div
        role="region"
        aria-label={ariaLabel}
        className={`flex flex-col items-center justify-center rounded-md border border-[#D4D2CC] bg-[#F2F0EB] p-6 text-center ${heightClass}`}
      >
        <p className="font-semibold text-[#18181B]">{t.errors.mapTitle}</p>
        <p className="mt-1 max-w-md text-sm text-[#52525B]">{t.errors.mapBody}</p>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className={`relative overflow-hidden bg-[#F2F0EB] ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      {tilesFailed && (
        <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2">
          <span className="rounded border border-[#FDBA74] bg-[#FFEDD5] px-2.5 py-1 text-xs font-medium text-[#9A3412] shadow-sm">
            {t.errors.tilesFailed}
          </span>
        </div>
      )}

      {/* Google Maps style bottom-left Lapisan (Layer Switcher) */}
      {showLayerControl && !povCamera && (
        <div
          className={`absolute bottom-4 left-3 z-20 flex flex-col items-start gap-2 transition-[left] duration-150 sm:flex-row sm:items-end ${
            drawerOpen ? 'md:left-[396px]' : 'md:left-4'
          }`}
        >
          {layersOpen && (
            <div className="grid max-w-[calc(100vw-24px)] grid-cols-2 gap-1.5 rounded-xl border border-[#D4D2CC] bg-white p-2 shadow-lg sm:order-2 sm:flex sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => setBaseLayer('standard')}
                aria-pressed={baseLayer === 'standard'}
                className={`flex min-h-[52px] min-w-[80px] flex-col items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                  baseLayer === 'standard'
                    ? 'border-2 border-[#0F5C52] bg-[#E6F2F0] text-[#0F5C52]'
                    : 'border-[#D4D2CC] bg-[#FAF9F6] text-[#18181B] hover:bg-[#F2F0EB]'
                }`}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z" />
                  <path d="M9 3v15M15 6v15" />
                </svg>
                <span>{t.home.layerStandard}</span>
              </button>

              <button
                type="button"
                onClick={() => setBaseLayer('satellite')}
                aria-pressed={baseLayer === 'satellite'}
                className={`flex min-h-[52px] min-w-[80px] flex-col items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                  baseLayer === 'satellite'
                    ? 'border-2 border-[#0F5C52] bg-[#E6F2F0] text-[#0F5C52]'
                    : 'border-[#D4D2CC] bg-[#FAF9F6] text-[#18181B] hover:bg-[#F2F0EB]'
                }`}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 010 18M12 3a13 13 0 000 18" />
                </svg>
                <span>{t.home.layerSatellite}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAccessOverlay((v) => !v)}
                aria-pressed={showAccessOverlay}
                className={`flex min-h-[52px] min-w-[84px] flex-col items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                  showAccessOverlay
                    ? 'border-2 border-[#0F5C52] bg-[#E6F2F0] text-[#0F5C52]'
                    : 'border-[#D4D2CC] bg-[#FAF9F6] text-[#18181B] hover:bg-[#F2F0EB]'
                }`}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="6" cy="18" r="2.5" />
                  <circle cx="18" cy="6" r="2.5" />
                  <path d="M8.5 18H13a3 3 0 003-3V8.5" />
                </svg>
                <span>{t.home.layerAccessibility}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLegend((v) => !v)}
                aria-pressed={showLegend}
                className={`flex min-h-[52px] min-w-[80px] flex-col items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-medium ${
                  showLegend
                    ? 'border-2 border-[#0F5C52] bg-[#E6F2F0] text-[#0F5C52]'
                    : 'border-[#D4D2CC] bg-[#FAF9F6] text-[#18181B] hover:bg-[#F2F0EB]'
                }`}
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M4 7h16M4 12h16M4 17h10" />
                </svg>
                <span>{t.home.layerLegend}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setLayersOpen((o) => !o)}
            aria-expanded={layersOpen}
            className="flex h-[60px] w-[60px] shrink-0 flex-col items-center justify-end overflow-hidden rounded-xl border-2 border-white bg-[#18181B] p-1 text-white shadow-md transition-transform hover:scale-[1.02] sm:order-1 sm:h-[68px] sm:w-[68px] sm:p-1.5"
            style={{
              backgroundImage:
                baseLayer === 'standard'
                  ? 'linear-gradient(135deg, #2C4A3E 0%, #1F332B 55%, #0F5C52 100%)'
                  : 'linear-gradient(135deg, #E6F2F0 0%, #D4E4DC 55%, #B8D2C6 100%)',
            }}
          >
            <span className="rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold leading-tight text-white">
              {t.home.layers}
            </span>
          </button>
        </div>
      )}

      {/* Floating compact legend when toggled */}
      {showLayerControl && !povCamera && showLegend && (
        <div
          aria-label={t.home.legend}
          className={`absolute left-3 z-30 flex max-w-[calc(100vw-24px)] flex-wrap items-center gap-1.5 rounded-xl border border-[#D4D2CC] bg-white/95 p-3 text-xs shadow-md sm:bottom-24 sm:max-w-md ${
            layersOpen ? 'bottom-[196px]' : 'bottom-24'
          } ${drawerOpen ? 'md:left-[396px]' : 'md:left-4'}`}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="font-semibold text-[#18181B]">{t.home.legend}</span>
            <button
              type="button"
              onClick={() => setShowLegend(false)}
              aria-label={t.common.close}
              className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold text-[#52525B] hover:bg-[#F2F0EB]"
            >
              ✕
            </button>
          </div>
          {LEGEND_STATUSES.map((st) => (
            <FeasibilityBadge key={st} status={st} compact />
          ))}
          <span className="inline-flex items-center gap-1.5 rounded border border-[#0F5C52] bg-[#E6F2F0] px-2 py-0.5 font-medium text-[#0F5C52]">
            <span aria-hidden="true" className="inline-block h-1.5 w-4 rounded-sm bg-[#0F5C52]" />
            <span>{t.home.legendRoute}</span>
          </span>
        </div>
      )}

      {/* Recenter button above MapLibre zoom controls (44x44 touch target) */}
      {showLayerControl && !povCamera && (
        <button
          type="button"
          onClick={handleRecenter}
          aria-label={t.home.recenter}
          title={t.home.recenter}
          className="absolute bottom-[112px] right-[10px] z-20 flex h-11 w-11 items-center justify-center rounded-lg bg-white text-lg font-bold text-[#18181B] shadow ring-1 ring-black/15 hover:bg-[#F2F0EB]"
        >
          ⌖
        </button>
      )}

      {!mapReady && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#F2F0EB]/80 text-sm text-[#52525B]">
          {t.loading.map}
        </div>
      )}
    </div>
  );
}
