import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { NotFoundPage } from '../routes/NotFoundPage';
import { PlayPage } from '../routes/PlayPage';
import { documentTitle, useDocumentTitle } from './useDocumentTitle';

function Titled({ title }: { title: string | null }) {
  useDocumentTitle(title);
  return null;
}

describe('useDocumentTitle', () => {
  it('adds the app name, and the home page keeps the bare name', () => {
    expect(documentTitle('Leaderboard')).toBe('Leaderboard · Sushi Racer');
    expect(documentTitle(null)).toBe('Sushi Racer');
  });

  it('follows the title as it changes', () => {
    const { rerender } = render(<Titled title="Room ABC234" />);
    expect(document.title).toBe('Room ABC234 · Sushi Racer');
    rerender(<Titled title="Room XYZ789" />);
    expect(document.title).toBe('Room XYZ789 · Sushi Racer');
  });

  it('names the page on each route change', async () => {
    const router = createMemoryRouter(
      [
        { path: '/play', element: <PlayPage /> },
        { path: '*', element: <NotFoundPage /> },
      ],
      { initialEntries: ['/play'] },
    );
    render(<RouterProvider router={router} />);
    expect(document.title).toBe('Play · Sushi Racer');
    await act(() => router.navigate('/nowhere'));
    expect(document.title).toBe('Page not found · Sushi Racer');
  });
});
