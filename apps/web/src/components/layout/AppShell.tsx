import { Outlet, useLocation } from 'react-router';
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
  return (
    <CommandsProvider global={global}>
      <div className="flex min-h-screen flex-col">
        <SkipLink />
        <Scenery />
        <UnlockToasts />
        <Header />
        <NoticeBanner />
        <main
          id="content"
          tabIndex={-1}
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
