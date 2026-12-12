import { useState } from 'react';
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

type TabId = 'summary' | 'access' | 'about';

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
  const [tab, setTab] = useState<TabId>('summary');
  const [copied, setCopied] = useState(false);

  const connected = segments.filter(
    (s) => s.fromNode === poi.nodeId || s.toNode === poi.nodeId,
  );
  const okCount = connected.filter((s) => feasibilityStatus(s, profile, now) === 'ok').length;
  const svThumbUrl = `https://maps.google.com/maps?q=&layer=c&cbll=${poi.lat},${poi.lng}&cbp=11,0,0,0,0&output=svembed`;

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#/?poi=${encodeURIComponent(poi.id)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <aside
      aria-label={poi.name}
      className="absolute bottom-3 left-3 right-3 top-[116px] z-30 flex flex-col overflow-hidden rounded-xl border border-[#D4D2CC] bg-white shadow-xl md:bottom-5 md:right-auto md:top-[68px] md:w-[372px]"
    >
      {/* Hero street-level preview (clickable to open 360 Mode POV) */}
      <div className="relative h-44 w-full shrink-0 overflow-hidden bg-[#E6F2F0]">
        <iframe
          src={svThumbUrl}
          title={`Pratinjau lokasi ${poi.name}`}
          width={372}
          height={176}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          className="pointer-events-none h-full w-full border-0"
        />
        <button
          type="button"
          onClick={() => onOpenPov(poi)}
          aria-label={`Buka Mode POV 360° untuk ${poi.name}`}
          className="absolute inset-0 flex items-end justify-start bg-gradient-to-t from-black/55 via-transparent to-black/15 p-3 text-left transition-opacity hover:from-black/65"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#18181B] shadow">
            <span aria-hidden="true">⟲</span>
            <span>Lihat 360° (Mode POV)</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.close}
          className="absolute right-2.5 top-2.5 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-white/95 text-sm font-bold text-[#18181B] shadow hover:bg-white"
        >
          ✕
        </button>
      </div>

      {/* Title & Category (strictly NO ratings/reviews) */}
      <div className="px-4 pt-3.5">
        <h2 className="text-xl font-bold leading-snug text-[#18181B]">{poi.name}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#52525B]">
          <span>{t.poiCategory[poi.category]}</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#0F5C52]">Informasi jalur kursi roda</span>
        </p>
      </div>

      {/* Google Maps style underline tabs */}
      <div role="tablist" aria-label="Detail lokasi" className="mt-3 flex border-b border-[#E5E3DD] px-2">
        {(
          [
            { id: 'summary', label: 'Ringkasan' },
            { id: 'access', label: `Akses (${connected.length})` },
            { id: 'about', label: 'Tentang' },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`min-h-[44px] flex-1 border-b-2 px-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#0F5C52] text-[#0F5C52]'
                  : 'border-transparent text-[#52525B] hover:text-[#18181B]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto p-4">
        {tab === 'summary' && (
          <div className="space-y-4">
            {/* Circular icon action row (Google Maps style) */}
            <div className="grid grid-cols-4 gap-1.5 border-b border-[#E5E3DD] pb-4 text-center">
              <button
                type="button"
                onClick={() => onRouteToHere(poi)}
                className="flex flex-col items-center gap-1.5 rounded-lg p-1 hover:bg-[#F2F0EB]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0F5C52] text-base font-bold text-white shadow-sm">
                  ↱
                </span>
                <span className="text-[11px] font-semibold text-[#0F5C52]">Rute</span>
              </button>

              <button
                type="button"
                onClick={() => onSetAsOrigin(poi)}
                className="flex flex-col items-center gap-1.5 rounded-lg p-1 hover:bg-[#F2F0EB]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E6F2F0] text-sm font-bold text-[#0F5C52]">
                  A
                </span>
                <span className="text-[11px] font-medium text-[#18181B]">Titik Awal</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenPov(poi)}
                className="flex flex-col items-center gap-1.5 rounded-lg p-1 hover:bg-[#F2F0EB]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E6F2F0] text-base font-bold text-[#0F5C52]">
                  ⟲
                </span>
                <span className="text-[11px] font-medium text-[#18181B]">Mode POV</span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="flex flex-col items-center gap-1.5 rounded-lg p-1 hover:bg-[#F2F0EB]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E6F2F0] text-sm font-bold text-[#0F5C52]">
                  ↗
                </span>
                <span className="text-[11px] font-medium text-[#18181B]">
                  {copied ? 'Tersalin' : 'Bagikan'}
                </span>
              </button>
            </div>

            {/* Clean info rows with icons */}
            <ul className="space-y-3 text-xs text-[#18181B]">
              <li className="flex items-start gap-3">
                <svg
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C52]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M12 21s-6-5.33-6-10a6 6 0 1112 0c0 4.67-6 10-6 10z" />
                  <circle cx="12" cy="11" r="2.2" />
                </svg>
                <div>
                  <p className="font-medium">Kawasan Universitas Brawijaya</p>
                  <p className="text-[#52525B]">Ketawanggede, Lowokwaru, Kota Malang</p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <svg
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C52]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="4.5" r="1.5" />
                  <path d="M10 9h4l1 5h4" />
                  <path d="M10 9v5.5a4 4 0 104 4" />
                </svg>
                <div>
                  <p className="font-medium">
                    {connected.length > 0
                      ? `${okCount} dari ${connected.length} ruas sekitar berstatus layak`
                      : 'Belum ada ruas terhubung'}
                  </p>
                  <p className="text-[#52525B]">
                    Dinilai untuk {t.profiles[profile].toLowerCase()}
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <svg
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0F5C52]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3.6 9h16.8M3.6 15h16.8M12 3a13 13 0 010 18M12 3a13 13 0 000 18" />
                </svg>
                <p className="tabular-nums text-[#52525B]">
                  Koordinat: {poi.lat.toFixed(5)}, {poi.lng.toFixed(5)}
                </p>
              </li>
            </ul>

            <div className="pt-1">
              <Link
                to={connected[0] ? `/lapor?segmen=${encodeURIComponent(connected[0].id)}` : '/lapor'}
                className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[#71717A] bg-white px-4 text-xs font-semibold text-[#18181B] hover:bg-[#F2F0EB]"
              >
                Laporkan kondisi jalur di sekitar sini
              </Link>
            </div>
          </div>
        )}

        {tab === 'access' && (
          <div className="space-y-2.5">
            {connected.length === 0 ? (
              <p className="text-xs text-[#52525B]">Belum ada data ruas terhubung di titik ini.</p>
            ) : (
              connected.map((seg) => {
                const status = feasibilityStatus(seg, profile, now);
                return (
                  <div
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
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'about' && (
          <div className="space-y-3 text-xs leading-relaxed text-[#52525B]">
            <p className="font-semibold text-[#18181B]">Informasi aksesibilitas lokasi</p>
            <p>
              Titik <strong>{poi.name}</strong> terhubung dengan {connected.length} ruas jalur di
              kawasan Universitas Brawijaya. Status kelayakan setiap ruas dihitung mengacu pada
              standar Permen PUPR No. 14/PRT/M/2017.
            </p>
            <p>
              Jika Anda menemukan hambatan baru di sekitar lokasi ini (misalnya perbaikan jalan atau
              ramp terhalang), silakan kirim pembaruan lewat menu{' '}
              <Link to="/lapor" className="font-medium text-[#0F5C52] underline">
                Lapor Kondisi
              </Link>
              .
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
