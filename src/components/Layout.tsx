import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { t } from '../i18n/id';
import { useAppStore } from '../store/useAppStore';
import type { Role } from '../types';

interface Props {
  onOpenDemo: () => void;
  children: ReactNode;
}

const ROLES: Role[] = ['user', 'moderator', 'manager'];

function NavIcon({ kind }: { kind: string }) {
  const cls = 'h-5 w-5 shrink-0';
  switch (kind) {
    case 'map':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3-6-3z" />
          <path d="M9 3v15M15 6v15" />
        </svg>
      );
    case 'report':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M12 9v4M12 17h.01" />
          <path d="M10.3 3.9L2.8 17.1A2 2 0 004.5 20h15a2 2 0 001.7-2.9L13.7 3.9a2 2 0 00-3.4 0z" />
        </svg>
      );
    case 'history':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
          <rect x="9" y="3" width="6" height="4" rx="1" />
          <path d="M9 12h6M9 16h4" />
        </svg>
      );
    case 'moderation':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M12 3l8 4v5c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V7l8-4z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
    case 'manager':
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <path d="M4 19h16M7 16V9M12 16V5M17 16v-4" />
        </svg>
      );
    default:
      return (
        <svg className={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 10v6M12 7h.01" />
        </svg>
      );
  }
}

export function Layout({ onOpenDemo, children }: Props) {
  const location = useLocation();
  const isMapHome = location.pathname === '/';
  const role = useAppStore((s) => s.role);
  const switchRole = useAppStore((s) => s.switchRole);
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { to: '/', label: t.nav.map, short: 'Peta', icon: 'map', end: true },
    { to: '/lapor', label: t.nav.report, short: 'Lapor', icon: 'report' },
    { to: '/laporan-saya', label: t.nav.myReports, short: 'Riwayat', icon: 'history' },
    ...(role === 'moderator'
      ? [{ to: '/moderasi', label: t.nav.moderation, short: 'Moderasi', icon: 'moderation' }]
      : []),
    ...(role === 'manager'
      ? [{ to: '/pengelola', label: t.nav.manager, short: 'Kelola', icon: 'manager' }]
      : []),
    { to: '/tentang', label: t.nav.about, short: 'Tentang', icon: 'about' },
  ];

  return (
    <div className={`flex bg-[#FAF9F6] text-[#18181B] ${isMapHome ? 'h-screen flex-col overflow-hidden md:flex-row' : 'min-h-screen flex-col md:flex-row'}`}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-[#0F5C52] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        {t.skipToContent}
      </a>

      {/* Desktop Left Slim Rail (Google Maps style) */}
      <aside className="hidden w-[72px] shrink-0 flex-col items-center justify-between border-r border-[#D4D2CC] bg-white py-3 md:flex">
        <div className="flex flex-col items-center gap-2">
          <Link
            to="/"
            aria-label={t.appName}
            title={t.appName}
            className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#F2F0EB]"
          >
            <img
              src={`${import.meta.env.BASE_URL}logo.jpg`}
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 rounded object-contain"
            />
          </Link>

          <nav aria-label={t.nav.label} className="mt-2 flex flex-col items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={item.label}
                aria-label={item.label}
                className={({ isActive }) =>
                  `flex min-h-[52px] w-[60px] flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-colors ${
                    isActive
                      ? 'bg-[#E6F2F0] text-[#0F5C52]'
                      : 'text-[#52525B] hover:bg-[#F2F0EB] hover:text-[#18181B]'
                  }`
                }
              >
                <NavIcon kind={item.icon} />
                <span className="truncate leading-none">{item.short}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onOpenDemo}
            title={t.nav.demoPanel}
            className="flex min-h-[48px] w-[60px] flex-col items-center justify-center gap-0.5 rounded-lg bg-[#0F5C52] px-1 text-[11px] font-semibold text-white hover:bg-[#0B473F]"
          >
            <span aria-hidden="true" className="text-sm leading-none">⚙</span>
            <span>Demo</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header (shown on < md) */}
      <header className="z-30 border-b border-[#D4D2CC] bg-white md:hidden">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <Link to="/" className="inline-flex min-h-[44px] items-center gap-2 text-[#18181B]">
            <img
              src={`${import.meta.env.BASE_URL}logo.jpg`}
              alt=""
              width={32}
              height={32}
              className="h-8 w-8 rounded object-contain"
            />
            <span className="text-base font-bold tracking-tight">{t.appName}</span>
          </Link>

          <div className="flex items-center gap-1.5">
            <label htmlFor="role-select-mobile" className="sr-only">
              {t.nav.role}
            </label>
            <select
              id="role-select-mobile"
              value={role}
              onChange={(e) => switchRole(e.target.value as Role)}
              aria-label={t.nav.role}
              className="min-h-[44px] rounded border border-[#71717A] bg-white px-2 text-xs font-medium text-[#18181B]"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t.roles[r]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onOpenDemo}
              className="min-h-[44px] rounded bg-[#0F5C52] px-2.5 text-xs font-semibold text-white"
            >
              Demo
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? t.nav.closeMenu : t.nav.openMenu}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded border border-[#D4D2CC] text-sm font-medium text-[#18181B]"
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav aria-label={t.nav.label} className="border-t border-[#E5E3DD] bg-white px-3 py-2">
            <ul className="flex flex-col">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-3 px-2 text-sm font-medium ${
                        isActive ? 'text-[#0F5C52] underline' : 'text-[#18181B]'
                      }`
                    }
                  >
                    <NavIcon kind={item.icon} />
                    <span>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      {/* Main Content Area */}
      <div className={`flex min-w-0 flex-1 flex-col ${isMapHome ? 'relative overflow-hidden' : ''}`}>
        {/* Top bar for non-map pages on desktop */}
        {!isMapHome && (
          <header className="hidden items-center justify-between border-b border-[#D4D2CC] bg-white px-6 py-2.5 md:flex">
            <div className="flex items-center gap-3">
              <span className="text-base font-bold text-[#18181B]">{t.appName}</span>
              <span className="rounded border border-[#D4D2CC] bg-[#FAF9F6] px-2 py-0.5 text-xs font-medium text-[#52525B]">
                {t.simulatedData}
              </span>
              <span className="rounded border border-[#D4D2CC] bg-[#E6F2F0] px-2 py-0.5 text-xs font-medium text-[#0F5C52]">
                {t.home.puprBadge}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="role-select" className="text-xs font-medium text-[#52525B]">
                {t.nav.role}:
              </label>
              <select
                id="role-select"
                value={role}
                onChange={(e) => switchRole(e.target.value as Role)}
                aria-label={t.nav.role}
                className="min-h-[44px] rounded border border-[#71717A] bg-white px-2.5 text-sm font-medium text-[#18181B]"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t.roles[r]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onOpenDemo}
                className="min-h-[44px] rounded bg-[#0F5C52] px-3.5 text-sm font-medium text-white hover:bg-[#0B473F]"
              >
                {t.nav.demoPanel}
              </button>
            </div>
          </header>
        )}

        <main
          id="main-content"
          className={
            isMapHome
              ? 'relative h-full w-full flex-1'
              : 'mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-6'
          }
        >
          {children}
        </main>

        {!isMapHome && (
          <footer className="border-t border-[#D4D2CC] bg-white">
            <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-xs text-[#52525B] sm:flex-row sm:items-center sm:justify-between md:px-6">
              <p>{t.disclaimer}</p>
              <Link to="/tentang" className="shrink-0 font-medium text-[#0F5C52] underline">
                {t.nav.about}
              </Link>
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
