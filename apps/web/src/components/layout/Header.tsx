import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router';
import { usePrefs } from '../../context/PrefsContext';
import { Logo } from '../sushi/LogoIcon';
import { AccountMenu } from './AccountMenu';
import { WorldPicker } from './WorldPicker';
import { keysTaken } from '../../lib/keyboard';
import { CommandLineButton } from '../command/CommandLineButton';

const NAV = [
  { to: '/race', label: 'Race' },
  { to: '/practice', label: 'Practice' },
  { to: '/play', label: 'Play' },
  { to: '/leaderboard', label: 'Leaderboard' },
];

function SunIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

export function ThemeToggle() {
  const { theme, toggleTheme, world } = usePrefs();
  const locked = world !== 'classic';
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      onClick={toggleTheme}
      disabled={locked}
      aria-label={locked ? 'Theme is set by the world' : `Switch to ${next} theme`}
      title={locked ? 'Theme is set by the world' : undefined}
      className="inline-flex h-10 w-10 items-center justify-center rounded-md text-text hover:bg-surface-2 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

export interface HeaderProps {
  logo?: React.ReactNode;
  account?: React.ReactNode;
}

export function Header({ logo, account }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !keysTaken()) setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [menuOpen]);
  const navClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-2 text-sm font-medium hover:bg-surface-2 md:px-2 lg:px-3 ${isActive ? 'text-link' : 'text-text'}`;

  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-2 px-3 sm:gap-4 sm:px-6 md:gap-2 md:px-4 lg:gap-4 lg:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Sushi Racer home">
          {logo ?? <Logo />}
        </Link>
        <nav aria-label="Main" className="mx-auto hidden gap-1 md:flex md:gap-0 lg:gap-1">
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={navClass}>
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2 md:ml-0 md:gap-1 lg:gap-2">
          <CommandLineButton />
          <ThemeToggle />
          <WorldPicker />
          {account ?? <AccountMenu />}
          <button
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-surface-2 md:hidden"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              aria-hidden="true"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav
          aria-label="Mobile"
          className="flex flex-col border-t border-border px-4 py-2 md:hidden"
        >
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} className={navClass} onClick={() => setMenuOpen(false)}>
              {n.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}
