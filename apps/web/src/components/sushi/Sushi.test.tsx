import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import {
  ACCESSORIES,
  SKINS,
  SUSHI_KINDS,
  SUSHI_NAMES,
  TRAILS,
  type SushiKind,
} from '@sushi/shared';
import { Sushi } from './Sushi';
import { SushiPicker } from './SushiPicker';
import { TrailArt } from './TrailArt';

describe('Sushi', () => {
  it.each(SUSHI_KINDS)('renders %s with its display name', (kind) => {
    render(<Sushi kind={kind} />);
    expect(screen.getByRole('img', { name: SUSHI_NAMES[kind] })).toBeInTheDocument();
  });

  it('face={false} renders no eyes', () => {
    const { container } = render(<Sushi kind="salmon-nigiri" face={false} />);
    expect(container.querySelectorAll('circle[r="2"]')).toHaveLength(0);
  });

  it.each(SKINS)('draws the %s skin with a face', (skin) => {
    const { container } = render(<Sushi kind="tamago" cosmetics={{ skin }} />);
    expect(container.querySelectorAll('circle[r="2"]')).toHaveLength(2);
    expect(container.querySelector('svg')!.childElementCount).toBeGreaterThan(3);
  });

  it.each(ACCESSORIES)('draws the %s on top', (accessory) => {
    const bare = render(<Sushi kind="tamago" />).container.innerHTML;
    const worn = render(<Sushi kind="tamago" cosmetics={{ accessory }} />).container.innerHTML;
    expect(worn.length).toBeGreaterThan(bare.length);
  });

  it.each(TRAILS)('draws the %s trail', (kind) => {
    render(<TrailArt kind={kind} />);
    expect(screen.getByTestId(`trail-${kind}`).childElementCount).toBe(1);
  });

  it('renders eyes by default', () => {
    const { container } = render(<Sushi kind="salmon-nigiri" />);
    expect(container.querySelectorAll('circle[r="2"]')).toHaveLength(2);
  });

  it.each(['idle', 'focused', 'hype', 'wince', 'celebrate', 'dizzy', 'sleep'] as const)(
    'renders mood %s on the face group',
    (mood) => {
      const { container } = render(<Sushi kind="ebi-nigiri" mood={mood} />);
      expect(container.querySelector(`[data-mood="${mood}"]`)).toBeInTheDocument();
    },
  );
});

describe('SushiPicker', () => {
  function Harness() {
    const [v, setV] = useState<SushiKind>('salmon-nigiri');
    return <SushiPicker value={v} onChange={setV} />;
  }

  it('moves selection with arrow keys', async () => {
    render(<Harness />);
    screen.getByRole('radio', { name: 'Salmon Nigiri' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Tuna Maki' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});
