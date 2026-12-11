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
  onSegmentClick?: (segmentId: string) => void;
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

function createPoiMarkerEl(poi: Poi): HTMLElement {
  const isDemoEndpoint = poi.id === 'poi-a' || poi.id === 'poi-b';
  const wrap = document.createElement('div');
  wrap.className = 'flex items-center gap-1 pointer-events-auto select-none';
  wrap.title = `${poi.name} (${t.poiCategory[poi.category]})`;

  const dot = document.createElement('span');
  dot.className = isDemoEndpoint
    ? 'inline-block h-3.5 w-3.5 rounded-full border-2 border-white bg-[#18181B] shadow-sm'
    : 'inline-block h-2.5 w-2.5 rounded-full border-2 border-[#18181B] bg-white shadow-sm';
  wrap.appendChild(dot);

  if (isDemoEndpoint) {
    const label = document.createElement('span');
    label.textContent = poi.id === 'poi-a' ? 'Titik A' : 'Titik B';
    label.className =
      'rounded border border-[#D4D2CC] bg-white/95 px-1.5 py-0.5 text-[11px] font-semibold text-[#18181B] shadow-sm';
    wrap.appendChild(label);
  }
  return wrap;
}

function createEndpointEl(letter: 'A' | 'B'): HTMLElement {
  const el = document.createElement('div');
  el.textContent = letter;
  el.className =
    letter === 'A'
      ? 'flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#0F5C52] text-xs font-bold text-white shadow'
      : 'flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#18181B] text-xs font-bold text-white shadow';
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
  onSegmentClick,
  onMapClick,
  ariaLabel,
  heightClass = 'h-[440px] lg:h-[580px]',
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const readyRef = useRef(false);
  const poiMarkersRef = useRef<Marker[]>([]);
  const endpointMarkersRef = useRef<Marker[]>([]);
  const hoverPopupRef = useRef<Popup | null>(null);

  const onSegmentClickRef = useRef(onSegmentClick);
  const onMapClickRef = useRef(onMapClick);
  const pickModeRef = useRef(pickMode);
  const segmentsRef = useRef(segments);
  const profileRef = useRef(profile);
  const nowRef = useRef(now);

  onSegmentClickRef.current = onSegmentClick;
  onMapClickRef.current = onMapClick;
  pickModeRef.current = pickMode;
  segmentsRef.current = segments;
  profileRef.current = profile;
  nowRef.current = now;

  const [mapError, setMapError] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [mapReady, setMapReady] = useState(false);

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
              attribution: '© OpenStreetMap contributors',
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
              paint: { 'raster-opacity': 0.92, 'raster-saturation': -0.18 },
            },
          ],
        },
      });
    } catch {
      setMapError(true);
      return;
    }

    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(
      new AttributionControl({
        compact: false,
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

      // Invisible wider hit target for touch & click accessibility.
      map.addLayer({
        id: 'segments-hit',
        type: 'line',
        source: 'segments',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-width': 20, 'line-opacity': 0 },
      });

      // Crisp white casing so accessibility colors stay legible over OSM roads/buildings.
      map.addLayer({
        id: 'segments-casing',
        type: 'line',
        source: 'segments',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#FFFFFF',
          'line-width': ['case', ['==', ['get', 'selected'], 1], 10, 7.5],
          'line-opacity': 0.92,
        },
      });

      map.addLayer({
        id: 'segments-line',
        type: 'line',
        source: 'segments',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['case', ['==', ['get', 'selected'], 1], 6.5, 4.2],
          'line-opacity': 0.95,
        },
      });

      map.addLayer({
        id: 'segments-impassable-dash',
        type: 'line',
        source: 'segments',
        filter: ['==', ['get', 'status'], 'impassable'],
        paint: {
          'line-color': '#FFFFFF',
          'line-width': 1.6,
          'line-dasharray': [2, 2],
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

      map.addLayer({
        id: 'route-casing',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#FFFFFF', 'line-width': 12 },
      });

      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#0F5C52', 'line-width': 7 },
      });

      // Fit nicely around all segments on initial load.
      if (segmentsRef.current.length > 0) {
        const bounds = new LngLatBounds();
        for (const s of segmentsRef.current) {
          for (const c of s.coordinates) bounds.extend(c);
        }
        map.fitBounds(bounds, { padding: 48, maxZoom: 17, duration: 0 });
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
    // Initialize map once; subsequent updates push GeoJSON data to existing sources.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
  }, [activeRoute, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    (map.getSource('heatmap') as GeoJSONSource | undefined)?.setData(heatmapToGeoJson(heatmapPoints));
  }, [heatmapPoints, mapReady]);

  // Render clean HTML markers for POIs so labels work without external glyph servers.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    for (const m of poiMarkersRef.current) m.remove();
    poiMarkersRef.current = pois.map((poi) =>
      new Marker({ element: createPoiMarkerEl(poi), anchor: 'left' })
        .setLngLat([poi.lng, poi.lat])
        .addTo(map),
    );
  }, [pois, mapReady]);

  // Render A / B origin & destination badges.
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
      className={`relative overflow-hidden rounded-md border border-[#D4D2CC] bg-[#F2F0EB] ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />

      <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap gap-2">
        <span className="rounded border border-[#D4D2CC] bg-white/95 px-2.5 py-1 text-xs font-medium text-[#18181B]">
          {t.simulatedData}
        </span>
        {tilesFailed && (
          <span className="rounded border border-[#FDBA74] bg-[#FFEDD5] px-2.5 py-1 text-xs font-medium text-[#9A3412]">
            {t.errors.tilesFailed}
          </span>
        )}
      </div>

      {!mapReady && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#F2F0EB]/80 text-sm text-[#52525B]">
          {t.loading.map}
        </div>
      )}
    </div>
  );
}
