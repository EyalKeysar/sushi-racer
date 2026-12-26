import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MODES } from '../../modes/registry';
import { hasModeLogo, ModeLogo } from './ModeLogo';

describe('ModeLogo', () => {
  it('every mode has its own logo', () => {
    for (const m of MODES) expect(hasModeLogo(m.id), m.id).toBe(true);
  });

  it('is decorative and sized', () => {
    const { container } = render(<ModeLogo id="raid" size={40} />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('width', '40');
    expect(svg).toHaveAttribute('data-mode-logo', 'raid');
  });

  it('gives each badge its own clip path', () => {
    const { container } = render(
      <>
        <ModeLogo id="public" />
        <ModeLogo id="code" />
      </>,
    );
    const ids = [...container.querySelectorAll('clipPath')].map((c) => c.id);
    expect(new Set(ids).size).toBe(2);
  });

  it('draws nothing for an unknown mode', () => {
    const { container } = render(<ModeLogo id="nope" />);
    expect(container).toBeEmptyDOMElement();
  });
});
