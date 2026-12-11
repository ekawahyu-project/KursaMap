import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadSeedData } from '../lib/seed';
import { buildGraph, type Graph } from '../lib/routing/graph';
import { effectiveSegments } from '../lib/segments';
import { simNow } from '../lib/time';
import { useAppStore } from '../store/useAppStore';
import type { DemoUser, SeedData, SegmentBase } from '../types';

interface SeedContextValue {
  seed: SeedData | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  basesMap: Map<string, SegmentBase>;
  segments: SegmentBase[];
  graph: Graph | null;
  usersMap: Map<string, DemoUser>;
  now: number;
}

const SeedContext = createContext<SeedContextValue | null>(null);

export function SeedProvider({ children }: { children: ReactNode }) {
  const [seed, setSeed] = useState<SeedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const hydrateFromSeed = useAppStore((s) => s.hydrateFromSeed);
  const overrides = useAppStore((s) => s.overrides);
  const timeOffsetMs = useAppStore((s) => s.timeOffsetMs);
  const dataVersion = useAppStore((s) => s.dataVersion);

  const reload = useCallback(() => setAttempt((a) => a + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    loadSeedData()
      .then((data) => {
        if (!active) return;
        setSeed(data);
        hydrateFromSeed(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt, hydrateFromSeed]);

  const basesMap = useMemo(
    () => new Map((seed?.segments ?? []).map((s) => [s.id, s])),
    [seed],
  );

  const segments = useMemo(
    () => (seed ? effectiveSegments(seed.segments, overrides) : []),
    [seed, overrides],
  );

  const graph = useMemo(
    () => (seed ? buildGraph(seed.nodes, segments) : null),
    [seed, segments],
  );

  const usersMap = useMemo(
    () => new Map((seed?.users ?? []).map((u) => [u.id, u])),
    [seed],
  );

  // Recomputed whenever simulated time offset or dataVersion changes.
  const now = useMemo(() => {
    void dataVersion;
    return simNow(timeOffsetMs);
  }, [timeOffsetMs, dataVersion]);

  const value = useMemo<SeedContextValue>(
    () => ({ seed, loading, error, reload, basesMap, segments, graph, usersMap, now }),
    [seed, loading, error, reload, basesMap, segments, graph, usersMap, now],
  );

  return <SeedContext.Provider value={value}>{children}</SeedContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSeed(): SeedContextValue {
  const ctx = useContext(SeedContext);
  if (!ctx) throw new Error('useSeed must be used within SeedProvider');
  return ctx;
}
