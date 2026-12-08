import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Tabs } from './Tabs';
import { ThemeToggle } from '../layout/Header';
import { renderWithProviders } from '../../test/utils';

describe('Button', () => {
  it('cannot be clicked when disabled', async () => {
    const onClick = vi.fn();
    renderWithProviders(
      <Button disabled onClick={onClick}>
        Go
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('ThemeToggle', () => {
  it('adds the dark class to <html>', async () => {
    localStorage.setItem('sr.theme', 'light');
    renderWithProviders(<ThemeToggle />);
    expect(document.documentElement).not.toHaveClass('dark');
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('sr.theme')).toBe('dark');
  });
});

describe('Tabs', () => {
  function Harness() {
    const [v, setV] = useState<'best' | 'avg'>('best');
    return (
      <Tabs
        label="Board"
        value={v}
        onChange={setV}
        options={[
          { value: 'best', label: 'Best race' },
          { value: 'avg', label: 'Average' },
        ]}
      />
    );
  }

  it('moves selection with arrow keys', async () => {
    renderWithProviders(<Harness />);
    const best = screen.getByRole('tab', { name: 'Best race' });
    expect(best).toHaveAttribute('aria-selected', 'true');
    best.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Average' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Average' })).toHaveFocus();
  });
});

describe('Dialog', () => {
  it('takes its accessible name from the visible heading', () => {
    renderWithProviders(
      <Dialog open onClose={() => {}} title="Delete your history?">
        <p>Body</p>
      </Dialog>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Delete your history?' });
    const heading = screen.getByRole('heading', { name: 'Delete your history?' });
    expect(dialog).toHaveAttribute('aria-labelledby', heading.id);
    expect(dialog).not.toHaveAttribute('aria-label');
  });
});
