import { describe, expect, it, vi } from 'vitest';
import type { ThemeSpec } from '@sushi/shared';
import { MODES } from '../../modes/registry';
import { WORLDS } from '../../themes/worlds';
import { complete } from '../complete';
import { runLine, type Outcome } from '../registry';
import type { CommandContext } from '../types';
import type { GlobalDeps } from './deps';
import { globalCommands } from './useGlobalCommands';

const MINE: ThemeSpec = { ...WORLDS[0]!, id: 'th_1', name: 'Wasabi Dreams' };

function setup(over: Partial<GlobalDeps> = {}, who: Partial<CommandContext> = {}) {
  const deps: GlobalDeps = {
    back: vi.fn(),
    createRoom: vi.fn(async () => 'ABC234'),
    username: 'sushi_fan',
    hasIdentity: true,
    setSushi: vi.fn(async () => {}),
    logout: vi.fn(async () => {}),
    theme: 'light',
    toggleTheme: vi.fn(),
    world: 'classic',
    worldSpec: null,
    setWorld: vi.fn(),
    worlds: WORLDS,
    customTheme: null,
    applyCustom: vi.fn(),
    themes: { mine: [{ id: 'th_1', spec: MINE } as never], shared: [] },
    reduceMotion: false,
    setReduceMotion: vi.fn(),
    ...over,
  };
  const navigate = vi.fn();
  const ctx: CommandContext = { path: '/', navigate, signedIn: true, admin: false, ...who };
  const commands = globalCommands(deps);
  const run = (line: string) => runLine(line, commands, ctx);
  return { deps, navigate, ctx, commands, run };
}

/** what a line led to, past any question */
async function done(outcome: Outcome) {
  return outcome.kind === 'confirm' ? outcome.go() : outcome;
}

describe('play', () => {
  it('offers every mode in MODES', () => {
    const { commands, ctx } = setup();
    const lines = complete('play ', commands, ctx, []).map((s) => s.line.trim());
    const offered = lines.filter((l) => !l.includes('--'));
    expect(offered).toEqual(MODES.map((m) => `play ${m.id}`));
    // and the practice options
    expect(lines.filter((l) => l.includes('--'))).toHaveLength(4);
  });

  it.each([
    ['play boss', '/boss'],
    ['play public', '/race'],
    ['play practice', '/practice'],
    ['play practice --sudden', '/practice?mode=sudden'],
    ['play practice --fog whiteout', '/practice?mode=fog&fog=whiteout'],
    ['play practice --code c --difficulty 3', '/practice?mode=code&language=c&difficulty=3'],
    ['play code', '/practice?mode=code&language=python'],
    ['play code --code javascript', '/practice?mode=code&language=javascript'],
    ['race', '/race'],
    ['raid', '/raid'],
    ['raid abc-234', '/raid/ABC234'],
    ['join abc234', '/r/ABC234'],
  ])('%s opens %s', async (line, to) => {
    const { run, navigate } = setup();
    expect(await run(line)).not.toHaveProperty('error');
    expect(navigate).toHaveBeenCalledWith(to);
  });

  it('refuses options that do not fit', async () => {
    const { run, navigate } = setup();
    expect(await run('play boss --sudden')).toMatchObject({
      error: 'Those options only work with practice.',
    });
    expect(await run('play practice --sudden --fog mist')).toMatchObject({
      error: 'Pick one of --sudden, --fog and --code.',
    });
    expect(await run('join abc')).toMatchObject({ error: expect.stringMatching(/6 letters/) });
    expect(navigate).not.toHaveBeenCalled();
  });

  it('makes a room and opens it', async () => {
    const { run, navigate, deps } = setup();
    expect(await run('room new')).toMatchObject({ message: expect.stringMatching(/ABC234/) });
    expect(deps.createRoom).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith('/r/ABC234');
    const failing = setup({ createRoom: () => Promise.reject(new Error('The kitchen is busy')) });
    expect(await failing.run('room new')).toMatchObject({ error: 'The kitchen is busy' });
  });
});

describe('go', () => {
  it('opens pages, and the control room only for admins', async () => {
    const { run, navigate, deps } = setup();
    await run('go leaderboard');
    expect(navigate).toHaveBeenLastCalledWith('/leaderboard');
    await run('go wardrobe');
    expect(navigate).toHaveBeenLastCalledWith('/wardrobe');
    expect(await run('go admin')).toMatchObject({ error: expect.stringMatching(/not a page/) });
    await run('back');
    expect(deps.back).toHaveBeenCalledOnce();
    const admin = setup({}, { admin: true });
    await admin.run('go admin');
    expect(admin.navigate).toHaveBeenCalledWith('/admin');
  });

  it('opens the leaderboard with its choices', async () => {
    const { run, navigate } = setup();
    await run('leaderboard');
    expect(navigate).toHaveBeenLastCalledWith('/leaderboard?board=best&period=all');
    await run('lb avg week python');
    expect(navigate).toHaveBeenLastCalledWith('/leaderboard?board=avg&period=week&language=python');
  });

  it('opens profiles', async () => {
    const { run, navigate } = setup();
    await run('profile');
    expect(navigate).toHaveBeenLastCalledWith('/u/sushi_fan');
    await run('profile tuna_roll');
    expect(navigate).toHaveBeenLastCalledWith('/u/tuna_roll');
    const guest = setup({ username: null }, { signedIn: false });
    expect(await guest.run('profile')).toMatchObject({ error: expect.stringMatching(/Guests/) });
  });
});

describe('account', () => {
  it('opens the log-in and sign-up pages with the name, never a password', async () => {
    const guest = setup({ username: null }, { signedIn: false });
    await guest.run('login sushi_fan');
    expect(guest.navigate).toHaveBeenLastCalledWith('/login?username=sushi_fan');
    await guest.run('signup');
    expect(guest.navigate).toHaveBeenLastCalledWith('/signup');
    expect(await setup().run('login')).toMatchObject({ error: 'You are already signed in.' });
  });

  it('opens the account page for accounts only', async () => {
    const { run, navigate } = setup();
    await run('password');
    expect(navigate).toHaveBeenLastCalledWith('/account');
    const guest = setup({ username: null }, { signedIn: false });
    expect(await guest.run('account')).toMatchObject({
      error: 'Guests have no password. Sign up first.',
    });
  });

  it('asks before logging out', async () => {
    const { run, deps, navigate } = setup();
    const asked = await run('logout');
    expect(asked).toMatchObject({ kind: 'confirm', question: 'Log out? Type y to confirm.' });
    expect(deps.logout).not.toHaveBeenCalled();
    expect(await done(asked)).toMatchObject({ message: 'Logged out.' });
    expect(navigate).toHaveBeenCalledWith('/');
    expect(deps.logout).toHaveBeenCalledOnce();
  });
});

describe('look', () => {
  it('switches light and dark, unless a world decides', async () => {
    const { run, deps } = setup();
    expect(await run('theme light')).toMatchObject({ message: 'Light theme.' });
    expect(deps.toggleTheme).not.toHaveBeenCalled();
    expect(await run('theme dark')).toMatchObject({ message: 'Dark theme.' });
    expect(deps.toggleTheme).toHaveBeenCalledOnce();
    const space = WORLDS.find((w) => w.id === 'space')!;
    const world = setup({ world: 'space', worldSpec: space });
    expect(await world.run('theme toggle')).toMatchObject({
      error: 'Space Station is always dark. Type world off to pick light or dark.',
    });
  });

  it('picks worlds and your own themes, and lists them', async () => {
    const { run, deps } = setup();
    expect(await run('world space')).toMatchObject({ message: 'World: Space Station.' });
    expect(deps.setWorld).toHaveBeenLastCalledWith('space');
    expect(await run('world wasabi-dreams')).toMatchObject({ message: 'World: Wasabi Dreams.' });
    expect(deps.applyCustom).toHaveBeenCalledWith(MINE);
    await run('world off');
    expect(deps.setWorld).toHaveBeenLastCalledWith('classic');
    const listed = await run('world list');
    expect(listed).toMatchObject({ stay: true, message: expect.stringMatching(/^• classic/) });
    expect(listed).toMatchObject({
      message: expect.stringMatching(/wasabi-dreams – Wasabi Dreams/),
    });
  });

  it('turns motion off and on, and changes your sushi', async () => {
    const { run, deps } = setup();
    expect(await run('motion off')).toMatchObject({ message: 'Reduced motion on.' });
    expect(deps.setReduceMotion).toHaveBeenLastCalledWith(true);
    await run('motion on');
    expect(deps.setReduceMotion).toHaveBeenLastCalledWith(false);
    expect(await run('sushi tamago')).toMatchObject({ message: 'You are Tamago now.' });
    expect(deps.setSushi).toHaveBeenCalledWith('tamago');
    expect(await run('sushi pizza')).toMatchObject({ error: expect.stringMatching(/not a kind/) });
  });
});
