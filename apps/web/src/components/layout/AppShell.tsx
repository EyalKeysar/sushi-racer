import { Link, Outlet } from 'react-router';

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-16 items-center gap-6 border-b border-border bg-surface px-6">
        <Link to="/" className="font-display text-xl font-bold">
          Sushi Racer
        </Link>
        <nav className="flex gap-4 text-sm">
          <Link to="/">Home</Link>
          <Link to="/practice">Practice</Link>
          <Link to="/leaderboard">Leaderboard</Link>
        </nav>
      </header>
      <main id="content" className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Outlet />
      </main>
      <footer className="py-6 text-center text-sm text-muted">
        Sushi Racer · Passages are public-domain classics · Runs on your own server
      </footer>
    </div>
  );
}
