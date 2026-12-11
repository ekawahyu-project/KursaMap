import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FeasibilityBadge } from '../components/FeasibilityBadge';
import { MapView, type HeatmapPoint } from '../components/MapView';
import { RoleGate } from '../components/RoleGate';
import { useSeed } from '../context/SeedContext';
import { formatDate, t } from '../i18n/id';
import { countReportsBySegment, toCsv, toGeoJson, type ExportRow } from '../lib/export';
import { polylineMidpoint } from '../lib/geo';
import { feasibilityStatus, freshnessState } from '../lib/segments';
import { useAppStore } from '../store/useAppStore';
import type { Feasibility } from '../types';

const SEVERITY_ORDER: Record<Feasibility, number> = {
  impassable: 0,
  difficult: 1,
  unknown: 2,
  ok: 3,
};

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function Manager() {
  const navigate = useNavigate();
  const { seed, segments, now } = useSeed();
  const role = useAppStore((s) => s.role);
  const reports = useAppStore((s) => s.reports);

  const reportCounts = useMemo(() => countReportsBySegment(reports), [reports]);

  const rows = useMemo<ExportRow[]>(() => {
    return segments
      .map((segment) => ({
        segment,
        status: feasibilityStatus(segment, 'manual', now),
        reportCount: reportCounts.get(segment.id) ?? 0,
      }))
      .sort((a, b) => {
        const sDiff = SEVERITY_ORDER[a.status] - SEVERITY_ORDER[b.status];
        if (sDiff !== 0) return sDiff;
        return b.reportCount - a.reportCount;
      });
  }, [segments, reportCounts, now]);

  const heatmapPoints = useMemo<HeatmapPoint[]>(() => {
    const pts: HeatmapPoint[] = [];
    for (const row of rows) {
      const baseWeight =
        row.status === 'impassable'
          ? 1.0
          : row.status === 'difficult'
            ? 0.65
            : row.status === 'unknown'
              ? 0.35
              : 0;
      const weight = baseWeight + row.reportCount * 0.4;
      if (weight <= 0) continue;
      const mid = polylineMidpoint(row.segment.coordinates);
      pts.push({ lat: mid.lat, lng: mid.lng, weight: Math.min(2, weight) });
    }
    return pts;
  }, [rows]);

  if (role !== 'manager') {
    return <RoleGate required="manager" />;
  }
  if (!seed) return null;

  const pendingCount = reports.filter((r) => r.status === 'pending').length;
  const verifiedCount = reports.filter((r) => r.status === 'verified').length;
  const staleOrUnverified = segments.filter((s) => freshnessState(s, now) !== 'fresh').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#D4D2CC] pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">{t.manager.title}</h1>
          <p className="mt-1 text-sm text-[#52525B]">{t.manager.intro}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadFile(toCsv(rows), 'kursamap-segmen.csv', 'text/csv;charset=utf-8')}
            className="min-h-[44px] rounded bg-[#0F5C52] px-4 text-sm font-semibold text-white hover:bg-[#0B473F]"
          >
            {t.manager.exportCsv}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadFile(toGeoJson(rows), 'kursamap-segmen.geojson', 'application/geo+json;charset=utf-8')
            }
            className="min-h-[44px] rounded border border-[#71717A] bg-white px-4 text-sm font-semibold text-[#18181B] hover:bg-[#F2F0EB]"
          >
            {t.manager.exportGeoJson}
          </button>
        </div>
      </div>

      {/* Live summary statistics derived strictly from current seed/store state */}
      <section aria-label={t.manager.stats} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-md border border-[#D4D2CC] bg-white p-4">
          <p className="text-xs font-medium text-[#52525B]">{t.manager.totalSegments}</p>
          <p className="mt-1 tabular-nums text-2xl font-bold text-[#18181B]">{segments.length}</p>
        </div>
        <div className="rounded-md border border-[#D4D2CC] bg-white p-4">
          <p className="text-xs font-medium text-[#52525B]">{t.manager.pendingReports}</p>
          <p className="mt-1 tabular-nums text-2xl font-bold text-[#9A3412]">{pendingCount}</p>
        </div>
        <div className="rounded-md border border-[#D4D2CC] bg-white p-4">
          <p className="text-xs font-medium text-[#52525B]">{t.manager.verifiedReports}</p>
          <p className="mt-1 tabular-nums text-2xl font-bold text-[#166534]">{verifiedCount}</p>
        </div>
        <div className="rounded-md border border-[#D4D2CC] bg-white p-4">
          <p className="text-xs font-medium text-[#52525B]">{t.manager.staleOrUnverified}</p>
          <p className="mt-1 tabular-nums text-2xl font-bold text-[#18181B]">{staleOrUnverified}</p>
        </div>
      </section>

      {/* Heatmap */}
      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#18181B]">{t.manager.heatmap}</h2>
        <p className="text-xs text-[#52525B]">{t.manager.heatmapHint}</p>
        <MapView
          segments={segments}
          pois={seed.pois}
          profile="manual"
          now={now}
          heatmapPoints={heatmapPoints}
          onSegmentClick={(id) => navigate(`/segmen/${id}`)}
          ariaLabel={t.manager.mapLabel}
          heightClass="h-[380px]"
        />
      </section>

      {/* Priority table */}
      <section className="space-y-2">
        <h2 className="text-base font-bold text-[#18181B]">{t.manager.priority}</h2>
        <p className="text-xs text-[#52525B]">{t.manager.priorityHint}</p>
        <div className="overflow-x-auto rounded-md border border-[#D4D2CC] bg-white">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#D4D2CC] bg-[#F2F0EB] text-xs font-semibold text-[#18181B]">
                <th className="px-4 py-3">{t.manager.colId}</th>
                <th className="px-4 py-3">{t.manager.colStatus}</th>
                <th className="px-4 py-3">{t.manager.colReports}</th>
                <th className="px-4 py-3">{t.manager.colVerified}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DD]">
              {rows.map(({ segment, status, reportCount }) => (
                <tr key={segment.id} className="hover:bg-[#FAF9F6]">
                  <td className="px-4 py-2.5 font-medium">
                    <Link to={`/segmen/${segment.id}`} className="text-[#0F5C52] underline">
                      {segment.id}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">
                    <FeasibilityBadge status={status} compact />
                  </td>
                  <td className="px-4 py-2.5 tabular-nums text-[#18181B]">{reportCount}</td>
                  <td className="px-4 py-2.5 text-[#52525B]">
                    {segment.lastVerifiedAt ? formatDate(segment.lastVerifiedAt) : t.segment.notVerified}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
