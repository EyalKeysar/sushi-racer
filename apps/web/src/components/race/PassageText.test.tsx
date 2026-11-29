import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

  it('keeps one caret that glides along a line and jumps between lines', () => {
    // pretend each character is 10 px wide and the line breaks after "Call me "
    const left = vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      const i = Number(this.dataset.i ?? 0);
      return (i < 8 ? i : i - 8) * 10;
    });
    const top = vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return Number(this.dataset.i ?? 0) < 8 ? 0 : 38;
    });
    const { rerender } = render(<PassageText text={TEXT} committed={0} input="" />);
    const caret = screen.getByTestId('caret');
    expect(caret.style.transition).toBe('transform 0ms linear');

    rerender(<PassageText text={TEXT} committed={0} input="C" />);
    expect(screen.getByTestId('caret')).toBe(caret); // same element, so CSS can animate it
    expect(caret.style.transform).toContain('translate(9px');
    const ms = Number(/transform (\d+(\.\d+)?)ms/.exec(caret.style.transition)![1]);
    expect(ms).toBeGreaterThanOrEqual(80);
    expect(ms).toBeLessThanOrEqual(160);

    rerender(<PassageText text={TEXT} committed={8} input="" />); // next line
    expect(caret.style.transition).toBe('transform 0ms linear');
    left.mockRestore();
    top.mockRestore();
  });

  it('hides words under fog but keeps typed and wrong characters visible', () => {
    const fog = { level: 'FOG' as const, msSinceGo: 100 };
    const { container, rerender } = render(
      <PassageText text={TEXT} committed={5} input="x" fog={fog} />,
    );
    expect(cls(container, 0)).toContain('text-correct'); // typed word
    expect(cls(container, 5)).toContain('text-error'); // wrong key
    expect(cls(container, 6)).toContain('text-text'); // rest of the current word
    expect(cls(container, 8)).toContain('text-transparent');
    expect(cls(container, 8)).toContain('border-dotted');
    // the screen-reader text is unchanged
    expect(screen.getByLabelText('Passage to type')).toHaveTextContent(TEXT);
    expect(screen.getByText('Next word: me')).toBeInTheDocument();

    const whiteout = { level: 'WHITEOUT' as const, msSinceGo: 5000 };
    rerender(<PassageText text={TEXT} committed={5} input="" fog={whiteout} />);
    expect(cls(container, 5)).toContain('text-transparent');
    expect(screen.getByTestId('caret')).toBeInTheDocument();

    rerender(<PassageText text={TEXT} committed={16} input="" fog={whiteout} finished />);
    expect(container.querySelectorAll('.text-transparent')).toHaveLength(0);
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
