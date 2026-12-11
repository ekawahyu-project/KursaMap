import { t } from '../i18n/id';
import type { Feasibility, Report, SegmentBase } from '../types';

export interface ExportRow {
  segment: SegmentBase;
  status: Feasibility;
  reportCount: number;
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: ExportRow[]): string {
  const lines = [t.csvHeaders.join(',')];
  for (const { segment: s, status, reportCount } of rows) {
    lines.push(
      [s.id, s.slopePct, s.widthCm, s.surface, s.obstacle, status, reportCount, s.lastVerifiedAt]
        .map(csvCell)
        .join(','),
    );
  }
  return lines.join('\n') + '\n';
}

export function toGeoJson(rows: ExportRow[]): string {
  return JSON.stringify(
    {
      type: 'FeatureCollection',
      features: rows.map(({ segment: s, status, reportCount }) => ({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: s.coordinates },
        properties: {
          id: s.id,
          slopePct: s.slopePct,
          widthCm: s.widthCm,
          surface: s.surface,
          obstacle: s.obstacle,
          status,
          reportCount,
          lastVerifiedAt: s.lastVerifiedAt,
          source: s.source,
        },
      })),
    },
    null,
    2,
  );
}

export function countReportsBySegment(reports: Report[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of reports) m.set(r.segmentId, (m.get(r.segmentId) ?? 0) + 1);
  return m;
}
