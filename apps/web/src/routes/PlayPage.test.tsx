import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderRoutes } from '../test/utils';
import { MODES, type ModeDef } from '../modes/registry';
import { PlayPage } from './PlayPage';

const TITLES = { race: 'Race', solo: 'Solo', coop: 'Co-op', training: 'Training' } as const;

function renderPlay(modes?: readonly ModeDef[]) {
  return renderRoutes(
    [
      { path: '/play', element: <PlayPage modes={modes} /> },
      { path: '/practice', element: <p>Practice screen</p> },
    ],
    '/play',
  );
}

describe('PlayPage', () => {
  it('shows every mode as a link under its group', () => {
    renderPlay();
    expect(screen.getByRole('heading', { level: 1, name: 'Play' })).toBeInTheDocument();
    for (const mode of MODES) {
      const section = screen.getByRole('region', { name: TITLES[mode.group] });
      const name = mode.name.replace(/[()]/g, '\\$&');
      const link = within(section).getByRole('link', { name: new RegExp(`^${name}`) });
      expect(link).toHaveAttribute('href', mode.to);
      expect(link).toHaveTextContent(mode.description);
    }
  });

  it('lists the public race and practice', () => {
    expect(MODES).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'public', to: '/race', group: 'race' }),
        expect.objectContaining({ id: 'practice', to: '/practice', group: 'solo' }),
      ]),
    );
  });

  it('hides empty groups and keeps the group order', () => {
    const mode = (id: string, group: ModeDef['group']): ModeDef => ({
      id,
      group,
      name: id,
      art: 'tamago',
      description: `${id} description`,
      to: `/${id}`,
    });
    renderPlay([mode('drill', 'training'), mode('sprint', 'race')]);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Race',
      'Training',
    ]);
  });

  it('opens a mode from the keyboard', async () => {
    const { router } = renderPlay();
    screen.getByRole('link', { name: /^Practice/ }).focus();
    await userEvent.keyboard('{Enter}');
    expect(router.state.location.pathname).toBe('/practice');
  });
});
