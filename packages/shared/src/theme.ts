/**
 * Themes as data. A theme can come from another player, so `parseThemeSpec` is strict: only the
 * known keys, only plain hex colours, nothing that could end up as CSS or markup of its own.
 */

export const THEME_TOKENS = [
  'bg',
  'surface',
  'surface-2',
  'border',
  'text',
  'text-muted',
  'primary',
  'primary-hover',
  'on-primary',
  'link',
  'correct',
  'error',
  'error-bg',
  'success',
  'warning-bg',
  'belt',
  'belt-slat',
  'belt-edge',
  'wood',
  'wood-dark',
  'noren',
  'focus',
  'plate-inner',
] as const;
export type ThemeToken = (typeof THEME_TOKENS)[number];

export const BELT_STYLES = [
  'slats',
  'bamboo',
  'neon',
  'pixel',
  'bubbles',
  'metal',
  'scanline',
  'frost',
  'magma',
  'lacquer',
] as const;
export const SCENERY = [
  'none',
  'neon',
  'woodblock',
  'pixel',
  'sea',
  'space',
  'terminal',
  'onsen',
  'volcano',
  'lanterns',
  'temple',
] as const;
export const PARTICLES = [
  'none',
  'petals',
  'bubbles',
  'stars',
  'rain',
  'bits',
  'snow',
  'embers',
  'leaves',
  'fireflies',
] as const;

export interface ThemeSpec {
  id: string;
  name: string;
  scheme: 'light' | 'dark';
  colors: Record<ThemeToken, string>;
  belt: (typeof BELT_STYLES)[number];
  scenery: (typeof SCENERY)[number];
  particles: (typeof PARTICLES)[number];
}

export const THEME_NAME_MAX = 30;
export const THEMES_PER_USER = 20;

/** a theme kept on the server */
export interface ThemeDTO {
  id: string;
  spec: ThemeSpec;
  shared: boolean;
  /** username */
  owner: string;
}

export interface ThemesDTO {
  mine: ThemeDTO[];
  /** shared by anyone, yourself included */
  shared: ThemeDTO[];
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const SPEC_KEYS = ['id', 'name', 'scheme', 'colors', 'belt', 'scenery', 'particles'] as const;

/** [foreground, background, lowest readable ratio] */
const CONTRAST_RULES: ReadonlyArray<readonly [ThemeToken, ThemeToken, number]> = [
  ['text', 'bg', 4.5],
  ['text', 'surface', 4.5],
  ['text-muted', 'surface', 4.5],
  ['correct', 'surface', 4.5],
  ['error', 'surface', 4.5],
  ['link', 'surface', 4.5],
  ['on-primary', 'primary', 4.5],
  ['focus', 'bg', 3],
];

/** WCAG 2 relative luminance of `#rrggbb` */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast of two `#rrggbb` colours, 1–21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Pairs of colours that would be hard to read, in words. */
export function contrastProblems(colors: ThemeSpec['colors']): string[] {
  return CONTRAST_RULES.flatMap(([fg, bg, needed]) => {
    const ratio = contrastRatio(colors[fg], colors[bg]);
    if (ratio >= needed) return [];
    // rounded down, so a failing pair never reads as passing
    const shown = (Math.floor(ratio * 10) / 10).toFixed(1);
    return [`${fg} on ${bg} is ${shown}:1, needs ${needed}:1`];
  });
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.includes(v as T);

/** the first key that is not allowed, or the first required key that is absent */
function keyProblem(value: object, allowed: readonly string[], what: string): string | null {
  const extra = Object.keys(value).find((k) => !allowed.includes(k));
  if (extra !== undefined) return `Unknown ${what}: ${extra.slice(0, 40)}`;
  const missing = allowed.find((k) => !Object.hasOwn(value, k));
  return missing === undefined ? null : `Missing ${what}: ${missing}`;
}

/** Checks a theme from outside. Returns a fresh copy, or says what is wrong with it. */
export function parseThemeSpec(value: unknown): ThemeSpec | { error: string } {
  if (!isObject(value)) return { error: 'A theme must be a JSON object' };
  const keys = keyProblem(value, SPEC_KEYS, 'field');
  if (keys) return { error: keys };
  const { id, name, scheme, colors, belt, scenery, particles } = value;
  if (typeof id !== 'string' || !ID.test(id)) return { error: 'Invalid theme id' };
  if (
    typeof name !== 'string' ||
    name.trim() === '' ||
    name.length > THEME_NAME_MAX ||
    /[<>]/.test(name)
  ) {
    return { error: `The name needs 1–${THEME_NAME_MAX} characters, without < or >` };
  }
  if (scheme !== 'light' && scheme !== 'dark') return { error: 'Scheme must be light or dark' };
  if (!oneOf(BELT_STYLES, belt)) return { error: 'Unknown belt style' };
  if (!oneOf(SCENERY, scenery)) return { error: 'Unknown scenery' };
  if (!oneOf(PARTICLES, particles)) return { error: 'Unknown particles' };
  if (!isObject(colors)) return { error: 'Colors must be an object' };
  const colorKeys = keyProblem(colors, THEME_TOKENS, 'colour');
  if (colorKeys) return { error: colorKeys };
  const checked = {} as Record<ThemeToken, string>;
  for (const token of THEME_TOKENS) {
    const colour = colors[token];
    if (typeof colour !== 'string' || !HEX.test(colour)) {
      return { error: `${token} must be a colour like #1a2b3c` };
    }
    checked[token] = colour;
  }
  return { id, name, scheme, belt, scenery, particles, colors: checked };
}
