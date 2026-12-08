// R30 – runs in <head> before the first paint, so a dark page does not flash white while the
// app loads. It is a separate file because the CSP allows no inline scripts. It puts back what
// the app saved last time (src/themes/bootColors.ts); the app takes over as soon as it starts.
(function () {
  try {
    var root = document.documentElement;
    var boot = JSON.parse(localStorage.getItem('sr.boot') || 'null');
    if (boot && typeof boot === 'object') {
      if (boot.dark === true) root.classList.add('dark');
      if (typeof boot.bg === 'string' && /^(#[0-9a-fA-F]{3,8}|rgba?\([0-9., ]+\))$/.test(boot.bg)) {
        root.style.backgroundColor = boot.bg;
      }
    } else if (
      !localStorage.getItem('sr.theme') &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      root.classList.add('dark');
    }
    if (localStorage.getItem('sr.reduceMotion') === '1') root.classList.add('reduce-motion');
  } catch {
    // storage blocked or broken: the app sets everything itself a moment later
  }
})();
