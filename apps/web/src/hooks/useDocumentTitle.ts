import { useEffect } from 'react';

export const APP_TITLE = 'Sushi Racer';

/** The tab title for a page title; the home page passes null and keeps the bare app name. */
export const documentTitle = (title: string | null) =>
  title ? `${title} · ${APP_TITLE}` : APP_TITLE;

/** R18 – names the tab and history entry after the page (WCAG 2.4.2). */
export function useDocumentTitle(title: string | null) {
  useEffect(() => {
    document.title = documentTitle(title);
  }, [title]);
}
