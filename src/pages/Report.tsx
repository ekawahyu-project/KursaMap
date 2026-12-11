import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapView } from '../components/MapView';
import { VERIFICATION } from '../config/accessibility';
import { useSeed } from '../context/SeedContext';
import { t } from '../i18n/id';
import { useAppStore } from '../store/useAppStore';
import type { Obstacle, Surface } from '../types';

const SURFACES: Surface[] = [
  'smooth',
  'paved',
  'cracked',
  'uneven',
  'gravel',
  'sand_mud',
  'broken',
  'unknown',
];
const OBSTACLES: Obstacle[] = [
  'none',
  'partial_temporary',
  'partial_permanent',
  'blocked',
  'stairs',
];

interface LocalPhoto {
  name: string;
  url: string;
}

export function Report() {
  const [searchParams] = useSearchParams();
  const { seed, basesMap, segments, usersMap, now } = useSeed();

  const profile = useAppStore((s) => s.profile);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const submitReport = useAppStore((s) => s.submitReport);

  const [segmentId, setSegmentId] = useState(searchParams.get('segmen') ?? '');
  const [slopeText, setSlopeText] = useState('');
  const [widthText, setWidthText] = useState('');
  const [surface, setSurface] = useState<Surface | ''>('');
  const [obstacle, setObstacle] = useState<Obstacle | ''>('');
  const [isTemporary, setIsTemporary] = useState(false);
  const [expiresAt, setExpiresAt] = useState('');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submittedSegId, setSubmittedSegId] = useState<string | null>(null);

  useEffect(() => {
    const q = searchParams.get('segmen');
    if (q) setSegmentId(q);
  }, [searchParams]);

  // Revoke object URLs on unmount to avoid leaking memory.
  useEffect(() => {
    return () => {
      for (const p of photos) URL.revokeObjectURL(p.url);
    };
  }, [photos]);

  if (!seed) return null;

  const currentUserName = usersMap.get(currentUserId)?.name ?? currentUserId;

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const remaining = VERIFICATION.maxPhotosPerReport - photos.length;
    if (remaining <= 0) {
      setError(t.report.errors.TOO_MANY_PHOTOS);
      return;
    }
    const added: LocalPhoto[] = [];
    for (const file of Array.from(files).slice(0, remaining)) {
      added.push({ name: file.name, url: URL.createObjectURL(file) });
    }
    setPhotos((prev) => [...prev, ...added]);
    setError(null);
  };

  const removePhoto = (index: number) => {
    setPhotos((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmittedSegId(null);

    let slopePct: number | undefined;
    if (slopeText.trim() !== '') {
      const n = Number(slopeText);
      if (Number.isNaN(n)) {
        setError(t.report.errors.INVALID_NUMBER);
        return;
      }
      slopePct = n;
    }

    let widthCm: number | undefined;
    if (widthText.trim() !== '') {
      const n = Number(widthText);
      if (Number.isNaN(n) || n <= 0) {
        setError(t.report.errors.INVALID_NUMBER);
        return;
      }
      widthCm = n;
    }

    const res = submitReport(
      {
        segmentId,
        slopePct,
        widthCm,
        surface: surface || undefined,
        obstacle: obstacle || undefined,
        note: note || undefined,
        photoCount: photos.length,
        photoNames: photos.map((p) => p.name),
        isTemporary,
        expiresAt: isTemporary && expiresAt ? new Date(expiresAt).toISOString() : undefined,
      },
      basesMap,
    );

    if (!res.ok) {
      setError(t.report.errors[res.error]);
      return;
    }

    setSubmittedSegId(res.report.segmentId);
    setSlopeText('');
    setWidthText('');
    setSurface('');
    setObstacle('');
    setIsTemporary(false);
    setExpiresAt('');
    setNote('');
    for (const p of photos) URL.revokeObjectURL(p.url);
    setPhotos([]);
  };

  return (
    <div className="space-y-5">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">{t.report.title}</h1>
        <p className="mt-1 text-sm text-[#52525B]">{t.report.intro}</p>
        <p className="mt-1 text-xs font-medium text-[#0F5C52]">{t.report.asUser(currentUserName)}</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <MapView
            segments={segments}
            pois={seed.pois}
            profile={profile}
            now={now}
            selectedSegmentId={segmentId || null}
            onSegmentClick={(id) => {
              setSegmentId(id);
              setError(null);
            }}
            ariaLabel={t.report.mapLabel}
            heightClass="h-[340px] lg:h-[520px]"
          />
          <p className="mt-2 text-xs text-[#52525B]">{t.report.segmentHint}</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-md border border-[#D4D2CC] bg-white p-5 lg:col-span-6"
        >
          {submittedSegId && (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#0F5C52] bg-[#E6F2F0] px-3 py-2.5 text-sm text-[#18181B]"
            >
              <span>{t.report.success}</span>
              <Link
                to={`/segmen/${submittedSegId}`}
                className="font-semibold text-[#0F5C52] underline"
              >
                {t.report.viewSegment}
              </Link>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded border border-[#FCA5A5] bg-[#FEE2E2] px-3 py-2 text-sm font-medium text-[#991B1B]"
            >
              {error}
            </p>
          )}

          <div>
            <label htmlFor="report-segment" className="block text-sm font-semibold text-[#18181B]">
              {t.report.segment}
            </label>
            <select
              id="report-segment"
              value={segmentId}
              onChange={(e) => setSegmentId(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
            >
              <option value="">{t.report.segmentPlaceholder}</option>
              {segments.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.id}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="report-slope" className="block text-sm font-semibold text-[#18181B]">
                {t.report.slope}
              </label>
              <input
                id="report-slope"
                type="number"
                step="0.5"
                value={slopeText}
                onChange={(e) => setSlopeText(e.target.value)}
                placeholder={t.report.notFilled}
                className="mt-1 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
              />
              <p className="mt-1 text-xs text-[#52525B]">{t.report.slopeHint}</p>
            </div>

            <div>
              <label htmlFor="report-width" className="block text-sm font-semibold text-[#18181B]">
                {t.report.width}
              </label>
              <input
                id="report-width"
                type="number"
                step="5"
                min="20"
                value={widthText}
                onChange={(e) => setWidthText(e.target.value)}
                placeholder={t.report.notFilled}
                className="mt-1 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="report-surface" className="block text-sm font-semibold text-[#18181B]">
                {t.report.surface}
              </label>
              <select
                id="report-surface"
                value={surface}
                onChange={(e) => setSurface(e.target.value as Surface | '')}
                className="mt-1 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
              >
                <option value="">{t.report.notFilled}</option>
                {SURFACES.map((s) => (
                  <option key={s} value={s}>
                    {t.surface[s]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-obstacle" className="block text-sm font-semibold text-[#18181B]">
                {t.report.obstacle}
              </label>
              <select
                id="report-obstacle"
                value={obstacle}
                onChange={(e) => setObstacle(e.target.value as Obstacle | '')}
                className="mt-1 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
              >
                <option value="">{t.report.notFilled}</option>
                {OBSTACLES.map((o) => (
                  <option key={o} value={o}>
                    {t.obstacle[o]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded border border-[#E5E3DD] bg-[#FAF9F6] p-3">
            <label className="flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-[#18181B]">
              <input
                type="checkbox"
                checked={isTemporary}
                onChange={(e) => setIsTemporary(e.target.checked)}
                className="h-4 w-4 accent-[#0F5C52]"
              />
              <span>{t.report.temporary}</span>
            </label>

            {isTemporary && (
              <div className="mt-2">
                <label htmlFor="report-expires" className="block text-xs font-medium text-[#52525B]">
                  {t.report.expiresAt}
                </label>
                <input
                  id="report-expires"
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded border border-[#71717A] bg-white px-3 text-sm text-[#18181B]"
                />
                <p className="mt-1 text-xs text-[#52525B]">
                  {t.report.expiresHint(VERIFICATION.tempReportDefaultTtlDays)}
                </p>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="report-photos" className="block text-sm font-semibold text-[#18181B]">
              {t.report.photos}
            </label>
            <input
              id="report-photos"
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => handleFiles(e.target.files)}
              className="mt-1 block w-full text-sm text-[#18181B] file:mr-3 file:min-h-[44px] file:rounded file:border file:border-[#71717A] file:bg-[#F2F0EB] file:px-3 file:text-sm file:font-medium file:text-[#18181B]"
            />
            <p className="mt-1 text-xs text-[#52525B]">{t.report.photosHint}</p>
            <p className="mt-1 text-xs font-medium text-[#9A3412]">{t.report.privacy}</p>

            {photos.length > 0 && (
              <ul className="mt-3 grid grid-cols-3 gap-2">
                {photos.map((p, idx) => (
                  <li key={`${p.name}-${idx}`} className="relative overflow-hidden rounded border border-[#D4D2CC]">
                    <img
                      src={p.url}
                      alt={`Pratinjau foto laporan ${p.name}`}
                      width={160}
                      height={120}
                      className="h-24 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      aria-label={t.report.removePhoto(p.name)}
                      className="w-full border-t border-[#D4D2CC] bg-white py-1 text-xs font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="report-note" className="block text-sm font-semibold text-[#18181B]">
                {t.report.note}
              </label>
              <span className="tabular-nums text-xs text-[#52525B]">
                {t.report.noteCount(note.length, VERIFICATION.maxNoteLength)}
              </span>
            </div>
            <textarea
              id="report-note"
              rows={3}
              maxLength={VERIFICATION.maxNoteLength}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 w-full rounded border border-[#71717A] bg-white p-3 text-sm text-[#18181B]"
            />
          </div>

          <button
            type="submit"
            className="min-h-[44px] w-full rounded bg-[#0F5C52] px-4 text-sm font-semibold text-white hover:bg-[#0B473F]"
          >
            {t.report.submit}
          </button>
        </form>
      </div>
    </div>
  );
}
