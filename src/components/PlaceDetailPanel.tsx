import { Link } from 'react-router-dom';
import { t } from '../i18n/id';
import { feasibilityStatus } from '../lib/segments';
import type { Poi, SegmentBase, WheelchairProfile } from '../types';
import { FeasibilityBadge } from './FeasibilityBadge';

interface Props {
  poi: Poi;
  segments: SegmentBase[];
  profile: WheelchairProfile;
  now: number;
  onClose: () => void;
  onRouteToHere: (poi: Poi) => void;
  onSetAsOrigin: (poi: Poi) => void;
  onOpenPov: (poi: Poi) => void;
}

export function PlaceDetailPanel({
  poi,
  segments,
  profile,
  now,
  onClose,
  onRouteToHere,
  onSetAsOrigin,
  onOpenPov,
}: Props) {
  const connected = segments.filter(
    (s) => s.fromNode === poi.nodeId || s.toNode === poi.nodeId,
  );

  return (
    <aside
      aria-label={poi.name}
      className="absolute bottom-3 left-3 right-3 top-[116px] z-30 flex flex-col overflow-hidden rounded-xl border border-[#D4D2CC] bg-white shadow-xl md:bottom-5 md:right-auto md:top-[68px] md:w-[372px]"
    >
      {/* Clean header band (no fake stock photos or ratings) */}
      <div className="flex items-start justify-between gap-3 border-b border-[#E5E3DD] bg-[#E6F2F0] px-4 py-3.5">
        <div className="min-w-0">
          <span className="inline-block rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0F5C52]">
            {t.poiCategory[poi.category]}
          </span>
          <h2 className="mt-1.5 text-lg font-bold leading-snug text-[#18181B]">{poi.name}</h2>
          <p className="mt-0.5 tabular-nums text-xs text-[#52525B]">
            {poi.lat.toFixed(5)}, {poi.lng.toFixed(5)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.close}
          className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-white/80 text-sm font-semibold text-[#18181B] hover:bg-white"
        >
          ✕
        </button>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {/* Google Maps style action row */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onRouteToHere(poi)}
            className="min-h-[44px] rounded-lg bg-[#0F5C52] px-3 text-xs font-semibold text-white hover:bg-[#0B473F]"
          >
            Rute ke sini
          </button>
          <button
            type="button"
            onClick={() => onSetAsOrigin(poi)}
            className="min-h-[44px] rounded-lg border border-[#71717A] bg-white px-3 text-xs font-semibold text-[#18181B] hover:bg-[#F2F0EB]"
          >
            Jadikan titik awal
          </button>
          <button
            type="button"
            onClick={() => onOpenPov(poi)}
            className="min-h-[44px] rounded-lg border border-[#0F5C52] bg-[#E6F2F0] px-3 text-xs font-semibold text-[#0F5C52] hover:bg-[#D5EBE7]"
          >
            Lihat Mode POV
          </button>
          <Link
            to={connected[0] ? `/lapor?segmen=${encodeURIComponent(connected[0].id)}` : '/lapor'}
            className="flex min-h-[44px] items-center justify-center rounded-lg border border-[#71717A] bg-white px-3 text-xs font-semibold text-[#18181B] hover:bg-[#F2F0EB]"
          >
            Laporkan kondisi
          </Link>
        </div>

        {/* Connected road segments & accessibility summary */}
        <section className="space-y-2.5 border-t border-[#E5E3DD] pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#52525B]">
            Akses jalur di sekitar lokasi ({connected.length} ruas)
          </h3>

          {connected.length === 0 ? (
            <p className="text-xs text-[#52525B]">Belum ada data ruas terhubung di titik ini.</p>
          ) : (
            <ul className="space-y-2">
              {connected.map((seg) => {
                const status = feasibilityStatus(seg, profile, now);
                return (
                  <li
                    key={seg.id}
                    className="rounded-lg border border-[#E5E3DD] bg-[#FAF9F6] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/segmen/${seg.id}`}
                        className="font-semibold text-[#0F5C52] underline"
                      >
                        {seg.id}
                      </Link>
                      <FeasibilityBadge status={status} compact />
                    </div>
                    <p className="mt-1.5 tabular-nums text-[#52525B]">
                      Panjang {t.units.meters(seg.lengthM)} · Kemiringan{' '}
                      {seg.slopePct !== null ? t.units.percent(seg.slopePct) : t.segment.unknownValue} ·
                      Lebar {seg.widthCm !== null ? t.units.cm(seg.widthCm) : t.segment.unknownValue}
                    </p>
                    <p className="mt-0.5 text-[#52525B]">Permukaan: {t.surface[seg.surface]}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );
}
