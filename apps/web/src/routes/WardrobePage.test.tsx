import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COSMETIC_SLOTS, NO_STATS, SLOT_ITEMS, type Identity, type Loadout } from '@sushi/shared';
import { LaneBelt } from '../components/race/Lane';
import { ACCESSORY_ART } from '../components/sushi/accessories';
import { SKIN_ART } from '../components/sushi/skins';
import { Sushi } from '../components/sushi/Sushi';
import { TrailArt } from '../components/sushi/TrailArt';
import { makeRacer } from '../test/fixtures';
import { mockFetch, renderRoutes } from '../test/utils';
import { AchievementsPage } from './AchievementsPage';
import { WardrobePage } from './WardrobePage';

const USER: Identity = { kind: 'user', id: 'u1', displayName: 'maki', sushi: 'tamago' };
const NEWS = {
  earned: [{ id: 'quick-roll', createdAt: '2026-11-30T10:00:00.000Z' }],
  stats: { ...NO_STATS, bestWpm: 64.4, finishedRaces: 12 },
};

afterEach(() => vi.unstubAllGlobals());

describe('cosmetic art', () => {
  it('draws every item', () => {
    for (const skin of SLOT_ITEMS.skin) expect(SKIN_ART[skin].body).toBeTruthy();
    for (const a of SLOT_ITEMS.accessory) expect(ACCESSORY_ART[a]).toBeTruthy();
    for (const trail of SLOT_ITEMS.trail) {
      const { container, unmount } = render(<TrailArt kind={trail} />);
      expect(container.querySelector('svg g, svg path')).not.toBeNull();
      unmount();
    }
    expect(COSMETIC_SLOTS).toHaveLength(5);
  });

  it('changes the piece, the plate and adds the accessory', () => {
    const svg = (cosmetics?: Loadout) =>
      render(<Sushi kind="tamago" cosmetics={cosmetics} />).container.innerHTML;
    const plain = svg();
    expect(plain).toContain('sushi-outline');
    expect(svg({ skin: 'flame-tuna' })).toContain('#C62828');
    expect(svg({ plate: 'jade' })).toContain('#00a86b');
    expect(svg({ accessory: 'crown' })).toContain('#FFCA28');
  });

  it('recolours your belt and trails you only while racing', () => {
    const lane = (status: 'RACING' | 'WAITING') => (
      <LaneBelt
        racer={makeRacer({
          racerId: 'a',
          slot: 0,
          status,
          cosmetics: { belt: 'gold', trail: 'stars' },
        })}
        isYou={false}
        status={status}
        passageLength={100}
        beltWidth={500}
        progressChars={10}
      />
    );
    const { container, rerender } = render(lane('RACING'));
    expect(container.querySelector<HTMLElement>('.belt')!.style.backgroundColor).toBe(
      'rgb(184, 134, 11)',
    );
    expect(screen.getByTestId('trail-stars')).toHaveClass('sushi-trail');
    rerender(lane('WAITING'));
    expect(screen.queryByTestId('trail-stars')).toBeNull();
  });
});

describe('WardrobePage', () => {
  it('locks what is not earned and saves the rest', async () => {
    const posts: unknown[] = [];
    vi.stubGlobal(
      'fetch',
      mockFetch({
        'GET /api/achievements': NEWS,
        'POST /api/me/loadout': (body: unknown) => {
          posts.push(body);
          return { identity: { ...USER, cosmetics: (body as { loadout: Loadout }).loadout } };
        },
      }),
    );
    renderRoutes([{ path: '/wardrobe', element: <WardrobePage /> }], '/wardrobe', {
      identity: USER,
    });
    const skins = await screen.findByRole('group', { name: 'Sushi' });
    const dragon = within(skins).getByRole('radio', { name: 'Dragon roll' });
    expect(dragon).toBeEnabled();
    expect(
      within(skins).getByRole('radio', { name: 'Rainbow nigiri Locked: Blur' }),
    ).toBeDisabled();
    expect(within(skins).getByRole('radio', { name: 'None' })).toBeChecked();
    await userEvent.click(dragon);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved. Looking sharp.')).toBeInTheDocument();
    expect(posts).toEqual([{ loadout: { skin: 'dragon-roll' } }]);
    expect(dragon).toBeChecked();
  });

  it('shows guests everything locked', async () => {
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/achievements': { earned: [], stats: NO_STATS } }));
    renderRoutes([{ path: '/wardrobe', element: <WardrobePage /> }], '/wardrobe');
    await screen.findByRole('group', { name: 'Belt' });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    const enabled = screen.getAllByRole('radio').filter((r) => !(r as HTMLInputElement).disabled);
    expect(enabled).toHaveLength(5); // "None" in each slot
  });
});

describe('AchievementsPage', () => {
  it('shows how far you are', async () => {
    vi.stubGlobal('fetch', mockFetch({ 'GET /api/achievements': NEWS }));
    renderRoutes([{ path: '/achievements', element: <AchievementsPage /> }], '/achievements', {
      identity: USER,
    });
    expect(await screen.findByText('1 of 22 earned')).toBeInTheDocument();
    const card = (name: string) =>
      screen.getByRole('progressbar', { name: `${name} progress` }).closest('li')!;
    expect(card('Quick Roll')).toHaveTextContent('Earned');
    expect(card('Quick Roll')).toHaveTextContent('60/60');
    expect(card('Quick Roll')).toHaveTextContent('Sushi: Dragon roll');
    expect(card('Lightning Maki')).toHaveTextContent('64/90');
    expect(card('Regular Customer')).toHaveTextContent('12/25');
    expect(card('Lifeguard')).toHaveTextContent('Emote: Got you');
  });
});
