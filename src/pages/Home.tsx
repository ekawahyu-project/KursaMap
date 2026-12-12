import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapView } from '../components/MapView';
import { PlaceDetailPanel } from '../components/PlaceDetailPanel';
import { PovHud, type PovState } from '../components/PovHud';
import { RouteCard } from '../components/RouteCard';
import { UpdateBanner, type RouteUpdateNotice } from '../components/UpdateBanner';
import { useSeed } from '../context/SeedContext';
import { t } from '../i18n/id';
import { haversineM, offsetToLatLng } from '../lib/geo';
import { computeRoutes } from '../lib/routing/route';
import { useAppStore } from '../store/useAppStore';
import type {
  AlternativeId,
  LatLng,
  Poi,
  PoiCategory,
  Role,
  RoutePoint,
  RoutingOutcome,
  WheelchairProfile,
} from '../types';

const PROFILES: WheelchairProfile[] = ['manual', 'electric', 'assisted'];
const ROLES: Role[] = ['user', 'moderator', 'manager'];
const CATEGORIES: ('all' | PoiCategory)[] = [
  'all',
  'destination',
  'ramp',
  'elevator',
  'accessible_toilet',
  'accessible_parking',
];

function fuzzyMatch(query: string, target: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = target.toLowerCase();
  if (hay.includes(q)) return true;
  // Simple subsequence match for typo tolerance
  let qi = 0;
  for (let i = 0; i < hay.length && qi < q.length; i++) {
    if (hay[i] === q[qi]) qi++;
  }
  return qi >= Math.max(2, q.length - 1);
}

export function Home() {
  const navigate = useNavigate();
  const { seed, segments, graph, now } = useSeed();

  const role = useAppStore((s) => s.role);
  const switchRole = useAppStore((s) => s.switchRole);
  const profile = useAppStore((s) => s.profile);
  const setProfile = useAppStore((s) => s.setProfile);
  const activeRoute = useAppStore((s) => s.activeRoute);
  const setActiveRoute = useAppStore((s) => s.setActiveRoute);
  const dataVersion = useAppStore((s) => s.dataVersion);

  const [origin, setOrigin] = useState<RoutePoint | null>(activeRoute?.origin ?? null);
  const [destination, setDestination] = useState<RoutePoint | null>(activeRoute?.destination ?? null);
  const [selectedId, setSelectedId] = useState<AlternativeId>(
    activeRoute?.selectedId ?? 'most_accessible',
  );
  const [picking, setPicking] = useState<'origin' | 'destination' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<RouteUpdateNotice | null>(null);

  const [directionsOpen, setDirectionsOpen] = useState(Boolean(activeRoute));
  const [selectedPoi, setSelectedPoi] = useState<Poi | null>(null);
  const [pov, setPov] = useState<PovState | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | PoiCategory>('all');
  const [focusPoint, setFocusPoint] = useState<LatLng | null>(null);

  useEffect(() => {
    if (!activeRoute) {
      setOrigin(null);
      setDestination(null);
      setNotice(null);
      return;
    }
    setOrigin(activeRoute.origin);
    setDestination(activeRoute.destination);
    setSelectedId(activeRoute.selectedId);
    setDirectionsOpen(true);
  }, [activeRoute]);

  useEffect(() => {
    if (!picking && !pov) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pov) setPov(null);
        else setPicking(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picking, pov]);

  const outcome: RoutingOutcome | null = useMemo(() => {
    if (!seed || !activeRoute) return null;
    return computeRoutes({
      nodes: seed.nodes,
      segments,
      origin: activeRoute.origin,
      destination: activeRoute.destination,
      profile,
      now,
      graph: graph ?? undefined,
    });
  }, [seed, activeRoute, segments, profile, now, graph]);

  const selectedRoute = useMemo(() => {
    if (!outcome || !outcome.ok) return null;
    return outcome.routes.find((r) => r.id === selectedId) ?? outcome.routes[0] ?? null;
  }, [outcome, selectedId]);

  useEffect(() => {
    void dataVersion;
    if (!activeRoute || !outcome) return;
    const sameProfile = activeRoute.profile === profile;

    if (!outcome.ok) {
      if (activeRoute.segmentIds.length > 0) {
        if (sameProfile) {
          setNotice({
            oldDistanceM: activeRoute.distanceM,
            newDistanceM: null,
            oldScore: activeRoute.score,
            newScore: null,
          });
        }
        setActiveRoute({
          ...activeRoute,
          profile,
          segmentIds: [],
          distanceM: 0,
          score: 0,
        });
      }
      return;
    }

    const next = outcome.routes.find((r) => r.id === activeRoute.selectedId) ?? outcome.routes[0]!;
    const segsChanged = next.segmentIds.join('|') !== activeRoute.segmentIds.join('|');
    const scoreChanged = next.accessibilityScore !== activeRoute.score;
    if (segsChanged || scoreChanged || !sameProfile) {
      if (sameProfile && activeRoute.segmentIds.length > 0 && (segsChanged || scoreChanged)) {
        setNotice({
          oldDistanceM: activeRoute.distanceM,
          newDistanceM: next.distanceM,
          oldScore: activeRoute.score,
          newScore: next.accessibilityScore,
        });
      }
      setActiveRoute({
        ...activeRoute,
        profile,
        selectedId: next.id,
        segmentIds: next.segmentIds,
        distanceM: next.distanceM,
        score: next.accessibilityScore,
      });
    }
  }, [dataVersion, activeRoute, outcome, profile, setActiveRoute]);

  const visiblePois = useMemo(() => {
    if (!seed) return [];
    if (categoryFilter === 'all') return seed.pois;
    return seed.pois.filter((p) => p.category === categoryFilter);
  }, [seed, categoryFilter]);

  const searchResults = useMemo(() => {
    if (!seed || !searchQuery.trim()) return [];
    return seed.pois.filter(
      (p) => fuzzyMatch(searchQuery, p.name) || fuzzyMatch(searchQuery, t.poiCategory[p.category]),
    );
  }, [seed, searchQuery]);

  const nearestSegmentToPoint = useMemo(() => {
    if (!pov || segments.length === 0) return null;
    let best = segments[0]!;
    let bestDist = Infinity;
    for (const seg of segments) {
      for (const c of seg.coordinates) {
        const d = haversineM({ lat: pov.lat, lng: pov.lng }, { lat: c[1], lng: c[0] });
        if (d < bestDist) {
          bestDist = d;
          best = seg;
        }
      }
    }
    return best;
  }, [pov, segments]);

  if (!seed) return null;

  const runRoute = (orig: RoutePoint, dest: RoutePoint) => {
    setFormError(null);
    setNotice(null);
    const res = computeRoutes({
      nodes: seed.nodes,
      segments,
      origin: orig,
      destination: dest,
      profile,
      now,
      graph: graph ?? undefined,
    });
    const first = res.ok ? res.routes[0] : undefined;
    setSelectedId(first?.id ?? 'most_accessible');
    setActiveRoute({
      origin: orig,
      destination: dest,
      profile,
      selectedId: first?.id ?? 'most_accessible',
      segmentIds: first?.segmentIds ?? [],
      distanceM: first?.distanceM ?? 0,
      score: first?.accessibilityScore ?? 0,
    });
  };

  const handlePoiSelect = (which: 'origin' | 'destination', poiId: string) => {
    setFormError(null);
    if (!poiId) {
      if (which === 'origin') setOrigin(null);
      else setDestination(null);
      return;
    }
    const poi = seed.pois.find((p) => p.id === poiId);
    if (!poi) return;
    const pt: RoutePoint = { lat: poi.lat, lng: poi.lng, label: poi.name, poiId: poi.id };
    if (which === 'origin') setOrigin(pt);
    else setDestination(pt);
  };

  const computeBearing = (from: LatLng, to: LatLng): number => {
    const dLng = ((to.lng - from.lng) * Math.PI) / 180;
    const lat1 = (from.lat * Math.PI) / 180;
    const lat2 = (to.lat * Math.PI) / 180;
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  };

  const openPovAtPoi = (poi: Poi) => {
    const conn = segments.find((s) => s.fromNode === poi.nodeId || s.toNode === poi.nodeId);
    let bearing = 0;
    if (conn && conn.coordinates.length >= 2) {
      const start = conn.fromNode === poi.nodeId ? conn.coordinates[0]! : conn.coordinates[conn.coordinates.length - 1]!;
      const next = conn.fromNode === poi.nodeId ? conn.coordinates[1]! : conn.coordinates[conn.coordinates.length - 2]!;
      bearing = computeBearing({ lat: start[1], lng: start[0] }, { lat: next[1], lng: next[0] });
    }
    setSelectedPoi(null);
    setDirectionsOpen(false);
    setPov({ lat: poi.lat, lng: poi.lng, bearing, title: poi.name });
  };

  const openPovOnRoute = () => {
    if (!selectedRoute || selectedRoute.coordinates.length < 2) return;
    const c0 = selectedRoute.coordinates[0]!;
    const c1 = selectedRoute.coordinates[1]!;
    setSelectedPoi(null);
    setDirectionsOpen(false);
    setPov({
      lat: c0[1],
      lng: c0[0],
      bearing: computeBearing({ lat: c0[1], lng: c0[0] }, { lat: c1[1], lng: c1[0] }),
      title: `${origin?.label ?? 'Asal'} → ${destination?.label ?? 'Tujuan'}`,
      routeStepIndex: 0,
    });
  };

  const handlePovStep = (dir: -1 | 1) => {
    if (!pov) return;
    if (
      pov.routeStepIndex !== undefined &&
      selectedRoute &&
      selectedRoute.coordinates.length >= 2
    ) {
      const coords = selectedRoute.coordinates;
      const nextIdx = Math.max(0, Math.min(coords.length - 1, pov.routeStepIndex + dir));
      const cur = coords[nextIdx]!;
      const look = coords[Math.min(coords.length - 1, nextIdx + 1)] ?? cur;
      const prev = coords[Math.max(0, nextIdx - 1)] ?? cur;
      const bearing =
        nextIdx < coords.length - 1
          ? computeBearing({ lat: cur[1], lng: cur[0] }, { lat: look[1], lng: look[0] })
          : computeBearing({ lat: prev[1], lng: prev[0] }, { lat: cur[1], lng: cur[0] });
      setPov({ ...pov, lat: cur[1], lng: cur[0], bearing, routeStepIndex: nextIdx });
      return;
    }
    // Free-roam step ~20 m along current bearing
    const stepM = 20 * dir;
    const rad = (pov.bearing * Math.PI) / 180;
    const nextPt = offsetToLatLng({ lat: pov.lat, lng: pov.lng }, Math.sin(rad) * stepM, Math.cos(rad) * stepM);
    setPov({ ...pov, lat: nextPt.lat, lng: nextPt.lng });
  };

  const handleMapPoiClick = (poi: Poi) => {
    setFocusPoint({ lat: poi.lat, lng: poi.lng });
    setDirectionsOpen(false);
    setSelectedPoi(poi);
  };

  const handleSearchPick = (poi: Poi) => {
    setSearchQuery(poi.name);
    setSearchFocused(false);
    setFocusPoint({ lat: poi.lat, lng: poi.lng });
    setDirectionsOpen(false);
    setSelectedPoi(poi);
  };

  const handleRouteToPoi = (poi: Poi) => {
    const pt: RoutePoint = { lat: poi.lat, lng: poi.lng, label: poi.name, poiId: poi.id };
    setSelectedPoi(null);
    setDirectionsOpen(true);
    if (!origin) {
      const defaultOrigin = seed.pois.find((p) => p.id === 'poi-a');
      if (defaultOrigin && defaultOrigin.id !== poi.id) {
        const oPt: RoutePoint = {
          lat: defaultOrigin.lat,
          lng: defaultOrigin.lng,
          label: defaultOrigin.name,
          poiId: defaultOrigin.id,
        };
        setOrigin(oPt);
        setDestination(pt);
        runRoute(oPt, pt);
        return;
      }
      setOrigin(pt);
      return;
    }
    setDestination(pt);
    runRoute(origin, pt);
  };

  const handleSetPoiAsOrigin = (poi: Poi) => {
    const pt: RoutePoint = { lat: poi.lat, lng: poi.lng, label: poi.name, poiId: poi.id };
    setSelectedPoi(null);
    setDirectionsOpen(true);
    setOrigin(pt);
    if (destination && destination.poiId !== poi.id) {
      runRoute(pt, destination);
    }
  };

  const handleMapClick = (point: LatLng) => {
    if (!picking) return;
    const pt: RoutePoint = {
      lat: point.lat,
      lng: point.lng,
      label: `${t.home.pointOnMap} (${point.lat.toFixed(4)}, ${point.lng.toFixed(4)})`,
    };
    if (picking === 'origin') setOrigin(pt);
    else setDestination(pt);
    setPicking(null);
    setFormError(null);
  };

  const handleFindRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!origin || !destination) {
      setFormError(t.home.needBoth);
      return;
    }
    runRoute(origin, destination);
  };

  const handleSwap = () => {
    const nextO = destination;
    const nextD = origin;
    setOrigin(nextO);
    setDestination(nextD);
    if (nextO && nextD) runRoute(nextO, nextD);
  };

  const handleSelectRoute = (id: AlternativeId) => {
    setSelectedId(id);
    if (activeRoute && outcome && outcome.ok) {
      const r = outcome.routes.find((x) => x.id === id);
      if (r) {
        setActiveRoute({
          ...activeRoute,
          selectedId: r.id,
          segmentIds: r.segmentIds,
          distanceM: r.distanceM,
          score: r.accessibilityScore,
        });
      }
    }
  };

  const handleClear = () => {
    setOrigin(null);
    setDestination(null);
    setActiveRoute(null);
    setNotice(null);
    setFormError(null);
    setSearchQuery('');
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <h1 className="sr-only">{t.home.title}</h1>

      {/* Full-viewport interactive map */}
      <MapView
        segments={segments}
        pois={visiblePois}
        profile={profile}
        now={now}
        activeRoute={selectedRoute}
        origin={origin}
        destination={destination}
        pickMode={picking !== null}
        showLayerControl
        drawerOpen={directionsOpen || selectedPoi !== null}
        focusPoint={focusPoint}
        povCamera={pov ? { lat: pov.lat, lng: pov.lng, bearing: pov.bearing } : null}
        onMapClick={handleMapClick}
        onPoiClick={handleMapPoiClick}
        onSegmentClick={(id) => navigate(`/segmen/${id}`)}
        ariaLabel={t.home.mapLabel}
        heightClass="h-full w-full"
      />

      {/* Top-Left Google Maps Floating Search Bar + Category Chips (hidden in POV mode) */}
      {!pov && (
      <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex flex-col gap-2 md:flex-row md:items-start">
        {/* Search pill */}
        <div className="pointer-events-auto relative w-full max-w-[372px] shrink-0">
          <div className="flex items-center rounded-full border border-[#D4D2CC] bg-white px-3 shadow-md focus-within:border-[#0F5C52]">
            <label htmlFor="map-search-input" className="sr-only">
              {t.home.searchPlaceholder}
            </label>
            <input
              id="map-search-input"
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.home.searchPlaceholder}
              className="min-h-[46px] min-w-0 flex-1 bg-transparent px-2 text-sm text-[#18181B] placeholder:text-[#52525B] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setSelectedPoi(null);
                setDirectionsOpen((o) => !o);
              }}
              aria-expanded={directionsOpen}
              aria-label={directionsOpen ? t.home.closeDirections : t.home.directions}
              title={t.home.directions}
              className={`ml-1 inline-flex min-h-[38px] items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors ${
                directionsOpen
                  ? 'bg-[#E6F2F0] text-[#0F5C52]'
                  : 'bg-[#0F5C52] text-white hover:bg-[#0B473F]'
              }`}
            >
              <span aria-hidden="true">↱</span>
              <span>{t.home.directions}</span>
            </button>
          </div>

          {/* Search dropdown results */}
          {searchFocused && searchQuery.trim().length > 0 && (
            <ul className="mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-[#D4D2CC] bg-white py-1 shadow-lg">
              {searchResults.length === 0 ? (
                <li className="px-4 py-2.5 text-xs text-[#52525B]">Lokasi tidak ditemukan di area uji UB.</li>
              ) : (
                searchResults.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onMouseDown={() => handleSearchPick(p)}
                      className="flex min-h-[44px] w-full items-center justify-between px-4 text-left text-sm text-[#18181B] hover:bg-[#F2F0EB]"
                    >
                      <span className="font-medium">{p.name}</span>
                      <span className="text-xs text-[#52525B]">{t.poiCategory[p.category]}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>

        {/* Floating category chips (just like Google Maps) */}
        <div
          role="group"
          aria-label="Filter kategori titik"
          className="no-scrollbar pointer-events-auto flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 md:pt-0.5"
        >
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                aria-pressed={active}
                className={`min-h-[40px] shrink-0 rounded-full border px-3.5 text-xs font-semibold shadow-sm transition-colors ${
                  active
                    ? 'border-[#0F5C52] bg-[#0F5C52] text-white'
                    : 'border-[#D4D2CC] bg-white text-[#18181B] hover:bg-[#F2F0EB]'
                }`}
              >
                {cat === 'all' ? t.home.allCategories : t.poiCategory[cat]}
              </button>
            );
          })}
        </div>

        {/* Desktop top-right role selector & simulation tag */}
        <div className="pointer-events-auto hidden shrink-0 items-center gap-2 md:flex">
          <span className="hidden rounded-full border border-[#D4D2CC] bg-white/95 px-3 py-1.5 text-xs font-medium text-[#18181B] shadow-sm xl:inline-block">
            {t.simulatedData}
          </span>
          <label htmlFor="role-select" className="sr-only">
            {t.nav.role}
          </label>
          <select
            id="role-select"
            value={role}
            onChange={(e) => switchRole(e.target.value as Role)}
            aria-label={t.nav.role}
            className="min-h-[40px] rounded-full border border-[#71717A] bg-white px-3 text-xs font-semibold text-[#18181B] shadow-sm"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t.roles[r]}
              </option>
            ))}
          </select>
        </div>
      </div>
      )}

      {/* Adaptive rerouting banner */}
      {notice && (
        <div className="absolute left-1/2 top-20 z-30 w-[calc(100%-24px)] max-w-lg -translate-x-1/2 shadow-lg md:top-16">
          <UpdateBanner notice={notice} onDismiss={() => setNotice(null)} />
        </div>
      )}

      {/* Place Detail Panel (when clicking a POI or picking from search, without ratings) */}
      {!pov && selectedPoi && (
        <PlaceDetailPanel
          poi={selectedPoi}
          segments={segments}
          profile={profile}
          now={now}
          onClose={() => setSelectedPoi(null)}
          onRouteToHere={handleRouteToPoi}
          onSetAsOrigin={handleSetPoiAsOrigin}
          onOpenPov={openPovAtPoi}
        />
      )}

      {/* Floating Left Directions & Route Summary Drawer (Google Maps style) */}
      {!pov && directionsOpen && (
        <aside
          aria-label={t.home.resultsTitle}
          className="absolute bottom-3 left-3 right-3 top-[116px] z-30 flex flex-col overflow-hidden rounded-xl border border-[#D4D2CC] bg-white shadow-xl md:bottom-5 md:right-auto md:top-[68px] md:w-[372px]"
        >
          <div className="flex items-center justify-between border-b border-[#E5E3DD] px-4 py-2">
            <h2 className="text-sm font-bold text-[#18181B]">{t.home.title}</h2>
            <button
              type="button"
              onClick={() => setDirectionsOpen(false)}
              aria-label={t.home.closeDirections}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-sm font-semibold text-[#52525B] hover:bg-[#F2F0EB]"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <form onSubmit={handleFindRoute} className="space-y-3">
              {/* Origin + Swap + Destination */}
              <div className="space-y-2">
                <div>
                  <label htmlFor="origin-select" className="block text-xs font-semibold text-[#52525B]">
                    {t.home.origin}
                  </label>
                  <div className="mt-1 flex gap-1.5">
                    <select
                      id="origin-select"
                      value={origin?.poiId ?? ''}
                      onChange={(e) => handlePoiSelect('origin', e.target.value)}
                      className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[#71717A] bg-white px-2.5 text-sm text-[#18181B]"
                    >
                      <option value="">{origin && !origin.poiId ? origin.label : t.home.choosePoi}</option>
                      {seed.pois.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setPicking(picking === 'origin' ? null : 'origin')}
                      aria-pressed={picking === 'origin'}
                      className={`min-h-[42px] shrink-0 rounded-lg border px-2.5 text-xs font-medium ${
                        picking === 'origin'
                          ? 'border-[#0F5C52] bg-[#E6F2F0] text-[#0F5C52]'
                          : 'border-[#71717A] bg-white text-[#18181B] hover:bg-[#F2F0EB]'
                      }`}
                    >
                      {t.home.pickOnMap}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSwap}
                    aria-label={t.home.swapPoints}
                    title={t.home.swapPoints}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-[#D4D2CC] bg-[#FAF9F6] px-3 text-xs font-medium text-[#18181B] hover:bg-[#F2F0EB]"
                  >
                    <span aria-hidden="true">⇅</span>
                    <span>Tukar</span>
                  </button>
                </div>

                <div>
                  <label htmlFor="destination-select" className="block text-xs font-semibold text-[#52525B]">
                    {t.home.destination}
                  </label>
                  <div className="mt-1 flex gap-1.5">
                    <select
                      id="destination-select"
                      value={destination?.poiId ?? ''}
                      onChange={(e) => handlePoiSelect('destination', e.target.value)}
                      className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-[#71717A] bg-white px-2.5 text-sm text-[#18181B]"
                    >
                      <option value="">
                        {destination && !destination.poiId ? destination.label : t.home.choosePoi}
                      </option>
                      {seed.pois.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setPicking(picking === 'destination' ? null : 'destination')}
                      aria-pressed={picking === 'destination'}
                      className={`min-h-[42px] shrink-0 rounded-lg border px-2.5 text-xs font-medium ${
                        picking === 'destination'
                          ? 'border-[#0F5C52] bg-[#E6F2F0] text-[#0F5C52]'
                          : 'border-[#71717A] bg-white text-[#18181B] hover:bg-[#F2F0EB]'
                      }`}
                    >
                      {t.home.pickOnMap}
                    </button>
                  </div>
                </div>
              </div>

              {picking && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#0F5C52] bg-[#E6F2F0] px-3 py-2 text-xs text-[#18181B]">
                  <span>{t.home.pickingHint(picking === 'origin' ? t.home.origin : t.home.destination)}</span>
                  <button
                    type="button"
                    onClick={() => setPicking(null)}
                    className="font-semibold text-[#0F5C52] underline"
                  >
                    {t.home.cancelPick}
                  </button>
                </div>
              )}

              <div>
                <label htmlFor="profile-select" className="block text-xs font-semibold text-[#52525B]">
                  {t.home.profile}
                </label>
                <select
                  id="profile-select"
                  value={profile}
                  onChange={(e) => setProfile(e.target.value as WheelchairProfile)}
                  className="mt-1 min-h-[42px] w-full rounded-lg border border-[#71717A] bg-white px-2.5 text-sm text-[#18181B]"
                >
                  {PROFILES.map((p) => (
                    <option key={p} value={p}>
                      {t.profiles[p]}
                    </option>
                  ))}
                </select>
              </div>

              {formError && (
                <p role="alert" className="text-xs font-medium text-[#991B1B]">
                  {formError}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 rounded-lg bg-[#0F5C52] px-4 text-sm font-semibold text-white hover:bg-[#0B473F]"
                >
                  {t.home.findRoute}
                </button>
                {activeRoute && (
                  <button
                    type="button"
                    onClick={handleClear}
                    className="min-h-[44px] rounded-lg border border-[#71717A] bg-white px-3 text-xs font-medium text-[#18181B] hover:bg-[#F2F0EB]"
                  >
                    {t.home.clearRoute}
                  </button>
                )}
              </div>
            </form>

            {/* Route results */}
            <section aria-labelledby="route-results-heading" className="space-y-3 border-t border-[#E5E3DD] pt-3">
              <h3 id="route-results-heading" className="text-xs font-bold uppercase tracking-wide text-[#52525B]">
                {t.home.resultsTitle}
              </h3>

              {!outcome && <p className="text-xs text-[#52525B]">{t.home.emptyResults}</p>}

              {outcome && !outcome.ok && (
                <div
                  role="alert"
                  className="rounded-lg border border-[#FCA5A5] bg-[#FEE2E2] p-3 text-xs text-[#18181B]"
                >
                  <p className="font-semibold text-[#991B1B]">{t.home.errorsByCode[outcome.error]}</p>
                  {outcome.blockingSegmentIds.length > 0 && (
                    <div className="mt-2">
                      <p className="font-medium">{t.home.blockingTitle}</p>
                      <ul className="mt-1 flex flex-wrap gap-1.5">
                        {outcome.blockingSegmentIds.map((id) => (
                          <li key={id}>
                            <Link
                              to={`/segmen/${id}`}
                              className="inline-block rounded border border-[#991B1B]/40 bg-white px-2 py-0.5 text-xs font-medium text-[#991B1B] underline"
                            >
                              {id}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <p className="mt-2 text-[#52525B]">{t.home.tryOtherProfile}</p>
                </div>
              )}

              {outcome && outcome.ok && (
                <div className="space-y-2.5">
                  {selectedRoute && (
                    <button
                      type="button"
                      onClick={openPovOnRoute}
                      className="min-h-[44px] w-full rounded-lg border border-[#0F5C52] bg-[#E6F2F0] px-4 text-xs font-semibold text-[#0F5C52] hover:bg-[#D5EBE7]"
                    >
                      Telusuri Rute dalam Mode POV
                    </button>
                  )}
                  {outcome.routes.map((route) => (
                    <RouteCard
                      key={route.id}
                      route={route}
                      selected={selectedRoute?.id === route.id}
                      onSelect={() => handleSelectRoute(route.id)}
                    />
                  ))}
                  <p className="rounded-lg border border-[#D4D2CC] bg-[#F2F0EB] p-2.5 text-[11px] leading-relaxed text-[#52525B]">
                    {t.disclaimer}
                  </p>
                </div>
              )}
            </section>
          </div>
        </aside>
      )}

      {/* Street-View style 360 POV Overlay */}
      {pov && (
        <PovHud
          pov={pov}
          nearestSegment={nearestSegmentToPoint}
          profile={profile}
          now={now}
          hasRouteSteps={pov.routeStepIndex !== undefined && Boolean(selectedRoute)}
          canStepBack={(pov.routeStepIndex ?? 0) > 0}
          canStepForward={
            pov.routeStepIndex !== undefined &&
            Boolean(selectedRoute) &&
            pov.routeStepIndex < (selectedRoute?.coordinates.length ?? 1) - 1
          }
          onStep={handlePovStep}
          onExit={() => setPov(null)}
        />
      )}
    </div>
  );
}
