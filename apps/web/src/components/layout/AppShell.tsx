import { Outlet, useLocation, useNavigation } from 'react-router';
import { CommandsProvider } from '../../commands/CommandsContext';
import { useGlobalCommands } from '../../commands/global/useGlobalCommands';
import { useFocusHeadingOnRouteChange } from '../../hooks/useFocusHeadingOnRouteChange';
import { Scenery } from '../scenery/Scenery';
import { CommandLine } from '../command/CommandLine';
import { Footer } from './Footer';
import { Header } from './Header';
import { NoticeBanner } from './NoticeBanner';
import { SkipLink } from './SkipLink';
import { UnlockToasts } from './UnlockToasts';

export function AppShell() {
  useFocusHeadingOnRouteChange(useLocation().pathname);
  const global = useGlobalCommands();
  // R14 – the next page's code is still loading
  const loading = useNavigation().state === 'loading';
  return (
    <CommandsProvider global={global}>
      <div className="flex min-h-screen flex-col">
        {loading && (
          <div
            aria-hidden="true"
            className="fixed inset-x-0 top-0 z-50 h-1 animate-pulse bg-primary motion-reduce:animate-none"
          />
        )}
        <SkipLink />
        <Scenery />
        <UnlockToasts />
        <Header />
        <NoticeBanner />
        <main
          id="content"
          tabIndex={-1}
          aria-busy={loading || undefined}
          className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-8 sm:px-6 lg:px-8"
        >
          <Outlet />
        </main>
        <Footer />
        <CommandLine />
      </div>
    </CommandsProvider>
  );
}
