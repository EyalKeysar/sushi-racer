import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { PassageText } from './PassageText';

const TEXT = 'Call me Ishmael.';

const cls = (c: HTMLElement, i: number) => c.querySelector(`[data-i="${i}"]`)?.className ?? '';

describe('PassageText', () => {
  it('colours typed, error and untyped characters', () => {
    const { container } = render(<PassageText text={TEXT} committed={5} input="mx " />);
    expect(cls(container, 0)).toContain('text-correct'); // committed
    expect(cls(container, 5)).toContain('text-correct'); // "m" typed correctly
    expect(cls(container, 6)).toContain('text-error'); // "x" over "e"
    expect(cls(container, 7)).toContain('text-error'); // space in error
    expect(container.querySelector('[data-i="7"]')?.textContent).toBe('·');
    expect(cls(container, 8)).toContain('text-text'); // untyped
  });

  it('underlines the current word only', () => {
    const { container } = render(<PassageText text={TEXT} committed={5} input="" />);
    expect(cls(container, 5)).toContain('underline');
    expect(cls(container, 6)).toContain('underline');
    expect(cls(container, 7)).not.toContain('underline'); // trailing space
    expect(cls(container, 0)).not.toContain('underline');
  });

  it('dims while locked and marks all correct when finished', () => {
    const { container, rerender } = render(
      <PassageText text={TEXT} committed={0} input="" locked />,
    );
    expect(container.firstElementChild?.className).toContain('opacity-55');
    rerender(<PassageText text={TEXT} committed={16} input="" finished />);
    expect(container.querySelectorAll('.text-correct')).toHaveLength(TEXT.length);
  });
});
