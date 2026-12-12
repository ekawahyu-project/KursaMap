import { t } from '../i18n/id';
import { feasibilityStatus } from '../lib/segments';
import type { SegmentBase, WheelchairProfile } from '../types';
import { FeasibilityBadge } from './FeasibilityBadge';

export interface PovState {
  lat: number;
  lng: number;
  bearing: number;
  title: string;
  routeStepIndex?: number;
}

interface Props {
  pov: PovState;
  nearestSegment?: SegmentBase | null;
  profile: WheelchairProfile;
  now: number;
  hasRouteSteps: boolean;
  canStepBack: boolean;
  canStepForward: boolean;
  onStep: (dir: -1 | 1) => void;
  onExit: () => void;
}

export function PovHud({
  pov,
  nearestSegment,
  profile,
  now,
  hasRouteSteps,
  canStepBack,
  canStepForward,
  onStep,
  onExit,
}: Props) {
  const heading = Math.round(((pov.bearing % 360) + 360) % 360);
  const svEmbedUrl = `https://maps.google.com/maps?q=&layer=c&cbll=${pov.lat},${pov.lng}&cbp=11,${heading},0,0,0&output=svembed`;
  const svExternalUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${pov.lat},${pov.lng}`;
  const segStatus = nearestSegment ? feasibilityStatus(nearestSegment, profile, now) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Mode POV ${pov.title}`}
      className="fixed inset-0 z-50"
    >
      {/* Interactive 360 Street View embed */}
      <iframe
        key={`${pov.lat.toFixed(5)},${pov.lng.toFixed(5)},${heading}`}
        src={svEmbedUrl}
        title={`Tampilan 360 derajat sekitar ${pov.title}`}
        width={1280}
        height={800}
        loading="eager"
        allow="accelerometer; gyroscope"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className="block h-full w-full border-0 bg-[#18181B]"
      />

      {/* Top-left Street View style info card */}
      <div className="pointer-events-auto absolute left-3 top-3 z-10 w-[calc(100%-132px)] max-w-xs rounded-xl bg-[#18181B]/95 p-3 text-white shadow-xl">
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            onClick={onExit}
            aria-label="Kembali ke peta"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg bg-white/10 text-base font-bold text-white hover:bg-white/20"
          >
            ←
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{pov.title}</p>
            <p className="text-[11px] text-[#D4D4D8]">Mode POV · Putar &amp; lihat sekitar 360°</p>
            {nearestSegment && segStatus && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <FeasibilityBadge status={segStatus} compact />
                <span className="text-[11px] text-[#E4E4E7]">
                  {nearestSegment.slopePct !== null ? `${nearestSegment.slopePct}%` : '?'} ·{' '}
                  {nearestSegment.widthCm !== null ? `${nearestSegment.widthCm} cm` : '?'}
                </span>
              </div>
            )}
            <a
              href={svExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-[11px] font-medium text-[#86EFAC] underline hover:text-white"
            >
              Buka di tab baru ↗
            </a>
          </div>
        </div>
      </div>

      {/* Top-right Exit button */}
      <button
        type="button"
        onClick={onExit}
        className="pointer-events-auto absolute right-3 top-3 z-10 flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#18181B]/90 px-4 text-xs font-semibold text-white shadow-lg hover:bg-[#18181B]"
      >
        <span aria-hidden="true">✕</span>
        <span>Keluar POV</span>
      </button>

      {/* Bottom-center route stepper when traversing an active route */}
      {hasRouteSteps && (
        <div
          role="group"
          aria-label="Telusuri langkah rute"
          className="pointer-events-auto absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[#18181B]/90 p-1.5 text-white shadow-xl"
        >
          <button
            type="button"
            onClick={() => onStep(-1)}
            disabled={!canStepBack}
            className="flex min-h-[44px] items-center gap-1 rounded-full px-4 text-xs font-semibold hover:bg-white/15 disabled:opacity-40"
          >
            <span aria-hidden="true">‹</span>
            <span>Titik Sebelumnya</span>
          </button>
          <button
            type="button"
            onClick={() => onStep(1)}
            disabled={!canStepForward}
            className="flex min-h-[44px] items-center gap-1 rounded-full bg-[#0F5C52] px-4 text-xs font-semibold text-white hover:bg-[#0B473F] disabled:opacity-40"
          >
            <span>Titik Berikutnya</span>
            <span aria-hidden="true">›</span>
          </button>
        </div>
      )}

      {/* Bottom-left Esc hint */}
      <div className="pointer-events-none absolute bottom-4 left-3 z-10 hidden rounded-lg bg-[#18181B]/80 px-3 py-1.5 text-[11px] text-[#E4E4E7] md:block">
        {t.simulatedData} · Tekan Esc untuk keluar
      </div>
    </div>
  );
}
