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
      { transform: 'translateY(0) scale(1, 1)' },
      { transform: 'translateY(-14px) scale(0.94, 1.08)' },
      { transform: 'translateY(0) scale(1.08, 0.92)' },
      { transform: 'translateY(-10px) scale(0.96, 1.05)' },
      { transform: 'translateY(0) scale(1, 1)' },
    ],
    { duration: 640, easing: 'cubic-bezier(.2,.8,.2,1)' },
  );
}

/** Crisp squash-and-stretch impulse on a clean word commit. */
export function wordNudge(el: HTMLElement) {
  if (reducedMotion() || typeof el.animate !== 'function') return;
  el.animate(
    [
      { transform: 'translateY(0) scale(1, 1)' },
      { transform: 'translateY(-4px) scale(1.09, 0.92)' },
      { transform: 'translateY(0) scale(1, 1)' },
    ],
    { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' },
  );
}

const SPARK_STYLES = [
  'background:#FFFDF7;border:1px solid #E8DFCF;border-radius:50%',
  'background:#FF7A59;border-radius:50%',
  'background:#FFD600;border-radius:50%',
];

/** Small burst of sparks behind the sushi when committing a word. */
export function burstSparks(container: HTMLElement, x: number, y: number, hot = false) {
  if (reducedMotion() || typeof Element.prototype.animate !== 'function') return;
  const count = hot ? 7 : 4;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.setAttribute('aria-hidden', 'true');
    const size = hot ? rand(4, 7) : rand(3, 5);
    const style = SPARK_STYLES[i % SPARK_STYLES.length] ?? SPARK_STYLES[0];
    el.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;pointer-events:none;z-index:30;${style}`;
    container.appendChild(el);
    const dx = -rand(16, hot ? 48 : 30);
    const dy = rand(-22, 10);
    const anim = el.animate(
      [
        { transform: 'translate(0,0) scale(1)', opacity: 0.95 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.2)`, opacity: 0 },
      ],
      { duration: rand(260, 420), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' },
    );
    anim.onfinish = () => el.remove();
  }
}
