/** DESIGN §6.7 – rice, sesame and nori confetti burst via the Web Animations API. */

function reducedMotion(): boolean {
  return (
    document.documentElement.classList.contains('reduce-motion') ||
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

const PARTICLES: Array<{ count: number; w: number; h: number; style: string }> = [
  {
    count: 10,
    w: 6,
    h: 10,
    style: 'background:#FFFDF7;border:1px solid #E8DFCF;border-radius:50%',
  },
  { count: 8, w: 3, h: 5, style: 'background:#1F2A24;border-radius:50%' },
  { count: 6, w: 6, h: 6, style: 'background:#1B2620' },
];

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Burst at (x, y) relative to `container` (which should be position: relative). */
export function burstConfetti(container: HTMLElement, x: number, y: number) {
  if (reducedMotion() || typeof Element.prototype.animate !== 'function') return;
  for (const kind of PARTICLES) {
    for (let i = 0; i < kind.count; i++) {
      const el = document.createElement('span');
      el.setAttribute('aria-hidden', 'true');
      el.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${kind.w}px;height:${kind.h}px;pointer-events:none;z-index:40;${kind.style}`;
      container.appendChild(el);
      const dx = rand(-120, 120);
      const peak = -rand(80, 140);
      const rot = rand(-360, 360);
      const anim = el.animate(
        [
          { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
          {
            transform: `translate(${dx * 0.6}px, ${peak}px) rotate(${rot / 2}deg)`,
            opacity: 1,
            offset: 0.4,
          },
          { transform: `translate(${dx}px, 160px) rotate(${rot}deg)`, opacity: 0 },
        ],
        {
          duration: 1200,
          delay: rand(0, 150),
          easing: 'cubic-bezier(.2,.8,.2,1)',
          fill: 'forwards',
        },
      );
      anim.onfinish = () => el.remove();
    }
  }
}

/** Two little hops on landing (DESIGN §6.7). */
export function hop(el: HTMLElement) {
  if (reducedMotion() || typeof el.animate !== 'function') return;
  el.animate(
    [
      { transform: 'translateY(0)' },
      { transform: 'translateY(-12px)' },
      { transform: 'translateY(0)' },
      { transform: 'translateY(-12px)' },
      { transform: 'translateY(0)' },
    ],
    { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' },
  );
}
