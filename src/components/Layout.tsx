import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { t } from '../i18n/id';
import { useAppStore } from '../store/useAppStore';
import type { Role } from '../types';

interface Props {
  onOpenDemo: () => void;
  children: ReactNode;
}

const ROLES: Role[] = ['user', 'moderator', 'manager'];

export function Layout({ onOpenDemo, children }: Props) {
  const role = useAppStore((s) => s.role);
  const switchRole = useAppStore((s) => s.switchRole);
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { to: '/', label: t.nav.map, end: true },
    { to: '/lapor', label: t.nav.report },
    { to: '/laporan-saya', label: t.nav.myReports },
    ...(role === 'moderator' ? [{ to: '/moderasi', label: t.nav.moderation }] : []),
    ...(role === 'manager' ? [{ to: '/pengelola', label: t.nav.manager }] : []),
    { to: '/tentang', label: t.nav.about },
  ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-[44px] items-center border-b-2 px-2.5 text-sm font-medium transition-colors ${
      isActive
        ? 'border-[#0F5C52] text-[#0F5C52]'
        : 'border-transparent text-[#52525B] hover:text-[#18181B]'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#18181B]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-[#0F5C52] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        {t.skipToContent}
      </a>

      <header className="border-b border-[#D4D2CC] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <Link to="/" className="inline-flex min-h-[44px] items-center gap-2 text-[#18181B]">
              <img
                src={`${import.meta.env.BASE_URL}logo.jpg`}
                alt=""
                width={34}
                height={34}
                className="h-8 w-8 rounded object-contain"
              />
              <span className="text-lg font-bold tracking-tight">{t.appName}</span>
            </Link>
            <span className="hidden rounded border border-[#D4D2CC] bg-[#FAF9F6] px-2 py-0.5 text-xs font-medium text-[#52525B] sm:inline-block">
              {t.simulatedData}
            </span>
          </div>

          <nav aria-label={t.nav.label} className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <label htmlFor="role-select" className="sr-only">
              {t.nav.role}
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
              className="min-h-[44px] rounded border border-[#0F5C52] bg-[#0F5C52] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#0B473F]"
            >
              {t.nav.demoPanel}
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-label={menuOpen ? t.nav.closeMenu : t.nav.openMenu}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded border border-[#D4D2CC] px-2.5 text-sm font-medium text-[#18181B] md:hidden"
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav
            aria-label={t.nav.label}
            className="border-t border-[#E5E3DD] bg-white px-4 py-2 md:hidden"
          >
            <ul className="flex flex-col">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center px-2 text-sm font-medium ${
                        isActive ? 'text-[#0F5C52] underline' : 'text-[#18181B]'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </header>

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        {children}
      </main>

      <footer className="border-t border-[#D4D2CC] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 text-xs text-[#52525B] sm:flex-row sm:items-center sm:justify-between">
          <p>{t.disclaimer}</p>
          <Link to="/tentang" className="shrink-0 font-medium text-[#0F5C52] underline">
            {t.nav.about}
          </Link>
        </div>
      </footer>
    </div>
  );
}
