import { useEffect, useRef } from 'react';

/** how long to wait for a page that renders its heading after loading data */
const WAIT_MS = 5000;

/** Focus is only taken from "nowhere" or the navigation the user just clicked. */
function mayTakeFocus() {
  const active = document.activeElement;
  return !active || active === document.body || !active.closest('main');
}

/** DESIGN §9 – on route change, move focus to the new page's h1. */
export function useFocusHeadingOnRouteChange(pathname: string) {
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return; // first load keeps the browser's default
    previous.current = pathname;
    const focusHeading = () => {
      const h1 = document.querySelector<HTMLElement>('main h1');
      if (!h1) return false;
      if (mayTakeFocus()) {
        h1.setAttribute('tabindex', '-1');
        h1.focus();
      }
      return true;
    };
    if (focusHeading()) return;
    const main = document.querySelector('main');
    if (!main) return;
    const observer = new MutationObserver(() => focusHeading() && stop());
    const timer = setTimeout(() => observer.disconnect(), WAIT_MS);
    const stop = () => {
      observer.disconnect();
      clearTimeout(timer);
    };
    observer.observe(main, { childList: true, subtree: true });
    return stop;
  }, [pathname]);
}
