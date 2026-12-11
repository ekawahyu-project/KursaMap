import { VERIFICATION } from '../../config/accessibility';
import type { Report } from '../../types';
import { MS_PER_HOUR } from '../time';

export type ReportInputError = 'NO_ATTRIBUTE' | 'TOO_MANY_PHOTOS' | 'NOTE_TOO_LONG' | 'NO_SEGMENT';

export type ReportDraft = Pick<
  Report,
  'segmentId' | 'slopePct' | 'widthCm' | 'surface' | 'obstacle' | 'note' | 'photoCount'
>;

export function validateReportDraft(d: ReportDraft): ReportInputError | null {
  if (!d.segmentId) return 'NO_SEGMENT';
  const hasAttr =
    d.slopePct !== undefined || d.widthCm !== undefined || d.surface !== undefined || d.obstacle !== undefined;
  if (!hasAttr) return 'NO_ATTRIBUTE';
  if (d.photoCount > VERIFICATION.maxPhotosPerReport) return 'TOO_MANY_PHOTOS';
  if ((d.note?.length ?? 0) > VERIFICATION.maxNoteLength) return 'NOTE_TOO_LONG';
  return null;
}

/** Same author + same segment within the duplicate window (simulated time). */
export function isDuplicateReport(
  reports: Report[],
  candidate: { authorId: string; segmentId: string },
  now: number,
): boolean {
  const windowMs = VERIFICATION.duplicateWindowHours * MS_PER_HOUR;
  return reports.some(
    (r) =>
      r.authorId === candidate.authorId &&
      r.segmentId === candidate.segmentId &&
      Math.abs(now - Date.parse(r.createdAt)) < windowMs,
  );
}
