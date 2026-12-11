import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FeasibilityBadge } from '../components/FeasibilityBadge';
import { MapView } from '../components/MapView';
import { RouteCard } from '../components/RouteCard';
import { UpdateBanner, type RouteUpdateNotice } from '../components/UpdateBanner';
import { useSeed } from '../context/SeedContext';
import { t } from '../i18n/id';
import { computeRoutes } from '../lib/routing/route';
import { useAppStore } from '../store/useAppStore';
import type {
  AlternativeId,
  Feasibility,
  LatLng,
  RoutePoint,
  RoutingOutcome,
  WheelchairProfile,
} from '../types';

const PROFILES: WheelchairProfile[] = ['manual', 'electric', 'assisted'];
const LEGEND_STATUSES: Feasibility[] = ['ok', 'difficult', 'impassable', 'unknown'];

export function Home() {
  const navigate = useNavigate();
  const { seed, segments, graph, now } = useSeed();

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

  // Sync local origin/destination when DemoPanel loads the A->B scenario or resets.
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
  }, [activeRoute]);

  useEffect(() => {
    if (!picking) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPicking(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picking]);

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

  // Adaptive rerouting: detect whenever effective segment data changes the active route
  // (works both when DemoPanel is used on / and after returning from /lapor or /segmen/:id).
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

  if (!seed) return null;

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
    setFormError(null);
    setNotice(null);
    const res = computeRoutes({
      nodes: seed.nodes,
      segments,
      origin,
      destination,
      profile,
      now,
      graph: graph ?? undefined,
    });
    const first = res.ok ? res.routes[0] : undefined;
    setSelectedId(first?.id ?? 'most_accessible');
    setActiveRoute({
      origin,
      destination,
      profile,
      selectedId: first?.id ?? 'most_accessible',
      segmentIds: first?.segmentIds ?? [],
      distanceM: first?.distanceM ?? 0,
      score: first?.accessibilityScore ?? 0,
    });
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
  };

  return (
    <div className="space-y-5">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">{t.home.title}</h1>
        <p className="mt-1 text-sm text-[#52525B]">{t.home.intro}</p>
      </div>

      {notice && <UpdateBanner notice={notice} onDismiss={() => setNotice(null)} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: controls + route results */}
        <div className="space-y-5 lg:col-span-5 xl:col-span-4">
          <form
            onSubmit={handleFindRoute}
            className="space-y-4 rounded-md border border-[#D4D2CC] bg-white p-4"
          >
            {/* Origin */}
            <div>
              <label htmlFor="origin-select" className="block text-sm font-semibold text-[#18181B]">
                {t.home.origin}
              </label>
              <div className="mt-1.5 flex gap-2">
                <select
                  id="origin-select"
                  value={origin?.poiId ?? ''}
                  onChange={(e) => handlePoiSelect('origin', e.target.value)}
                  className="min-h-[44px] min-w-0 flex-1 rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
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
                  className={`min-h-[44px] shrink-0 rounded border px-3 text-sm font-medium ${
                    picking === 'origin'
                      ? 'border-[#0F5C52] bg-[#E6F2F0] text-[#0F5C52]'
                      : 'border-[#71717A] bg-white text-[#18181B] hover:bg-[#F2F0EB]'
                  }`}
                >
                  {t.home.pickOnMap}
                </button>
              </div>
            </div>

            {/* Destination */}
            <div>
              <label htmlFor="destination-select" className="block text-sm font-semibold text-[#18181B]">
                {t.home.destination}
              </label>
              <div className="mt-1.5 flex gap-2">
                <select
                  id="destination-select"
                  value={destination?.poiId ?? ''}
                  onChange={(e) => handlePoiSelect('destination', e.target.value)}
                  className="min-h-[44px] min-w-0 flex-1 rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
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
                  className={`min-h-[44px] shrink-0 rounded border px-3 text-sm font-medium ${
                    picking === 'destination'
                      ? 'border-[#0F5C52] bg-[#E6F2F0] text-[#0F5C52]'
                      : 'border-[#71717A] bg-white text-[#18181B] hover:bg-[#F2F0EB]'
                  }`}
                >
                  {t.home.pickOnMap}
                </button>
              </div>
            </div>

            {picking && (
              <div className="flex items-center justify-between gap-2 rounded border border-[#0F5C52] bg-[#E6F2F0] px-3 py-2 text-xs text-[#18181B]">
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

            {/* Profile */}
            <div>
              <label htmlFor="profile-select" className="block text-sm font-semibold text-[#18181B]">
                {t.home.profile}
              </label>
              <select
                id="profile-select"
                value={profile}
                onChange={(e) => setProfile(e.target.value as WheelchairProfile)}
                className="mt-1.5 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
              >
                {PROFILES.map((p) => (
                  <option key={p} value={p}>
                    {t.profiles[p]}
                  </option>
                ))}
              </select>
            </div>

            {formError && (
              <p role="alert" className="text-sm font-medium text-[#991B1B]">
                {formError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[44px] flex-1 rounded bg-[#0F5C52] px-4 text-sm font-semibold text-white hover:bg-[#0B473F]"
              >
                {t.home.findRoute}
              </button>
              {activeRoute && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="min-h-[44px] rounded border border-[#71717A] bg-white px-3.5 text-sm font-medium text-[#18181B] hover:bg-[#F2F0EB]"
                >
                  {t.home.clearRoute}
                </button>
              )}
            </div>
          </form>

          {/* Route results */}
          <section aria-labelledby="route-results-heading" className="space-y-3">
            <h2 id="route-results-heading" className="text-base font-bold text-[#18181B]">
              {t.home.resultsTitle}
            </h2>

            {!outcome && (
              <p className="rounded-md border border-[#D4D2CC] bg-white p-4 text-sm text-[#52525B]">
                {t.home.emptyResults}
              </p>
            )}

            {outcome && !outcome.ok && (
              <div
                role="alert"
                className="rounded-md border border-[#FCA5A5] bg-[#FEE2E2] p-4 text-sm text-[#18181B]"
              >
                <p className="font-semibold text-[#991B1B]">{t.home.errorsByCode[outcome.error]}</p>
                {outcome.blockingSegmentIds.length > 0 && (
                  <div className="mt-2">
                    <p className="font-medium">{t.home.blockingTitle}</p>
                    <ul className="mt-1 flex flex-wrap gap-2">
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
                <p className="mt-2 text-xs text-[#52525B]">{t.home.tryOtherProfile}</p>
              </div>
            )}

            {outcome && outcome.ok && (
              <div className="space-y-3">
                {outcome.routes.map((route) => (
                  <RouteCard
                    key={route.id}
                    route={route}
                    selected={selectedRoute?.id === route.id}
                    onSelect={() => handleSelectRoute(route.id)}
                  />
                ))}
                <p className="rounded border border-[#D4D2CC] bg-[#F2F0EB] p-3 text-xs text-[#52525B]">
                  {t.disclaimer}
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Right column: map + legend */}
        <div className="space-y-3 lg:col-span-7 xl:col-span-8">
          <MapView
            segments={segments}
            pois={seed.pois}
            profile={profile}
            now={now}
            activeRoute={selectedRoute}
            origin={origin}
            destination={destination}
            pickMode={picking !== null}
            onMapClick={handleMapClick}
            onSegmentClick={(id) => navigate(`/segmen/${id}`)}
            ariaLabel={t.home.mapLabel}
          />

          <section
            aria-label={t.home.legend}
            className="flex flex-wrap items-center gap-2 rounded-md border border-[#D4D2CC] bg-white px-4 py-3 text-xs"
          >
            <span className="mr-1 font-semibold text-[#18181B]">{t.home.legend}:</span>
            {LEGEND_STATUSES.map((st) => (
              <FeasibilityBadge key={st} status={st} compact />
            ))}
            <span className="inline-flex items-center gap-1.5 rounded border border-[#0F5C52] bg-[#E6F2F0] px-2 py-0.5 font-medium text-[#0F5C52]">
              <span aria-hidden="true" className="inline-block h-1.5 w-4 rounded-sm bg-[#0F5C52]" />
              <span>{t.home.legendRoute}</span>
            </span>
          </section>
        </div>
      </div>
    </div>
  );
}
