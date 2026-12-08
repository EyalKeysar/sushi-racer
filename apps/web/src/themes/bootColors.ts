/** Read by public/theme-boot.js before the app starts (R30). */
export const BOOT_KEY = 'sr.boot';

/**
 * Called after the app has put its theme on `<html>`: drops the boot script's stand-in
 * background and saves what the page looks like now for the next visit's first paint.
 */
export function rememberBootColors() {
  const root = document.documentElement;
  root.style.removeProperty('background-color');
  if (root.getAttribute('style') === '') root.removeAttribute('style');
  try {
    const bg = getComputedStyle(document.body).backgroundColor;
    localStorage.setItem(
      BOOT_KEY,
      JSON.stringify({ dark: root.classList.contains('dark'), ...(bg ? { bg } : {}) }),
    );
  } catch {
    // storage full or blocked: the next visit just starts from the default colours
  }
}
