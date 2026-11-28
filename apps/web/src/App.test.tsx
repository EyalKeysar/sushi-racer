import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { routes } from './router';
import { renderRoutes } from './test/utils';

describe('app routes', () => {
  it('renders the home page heading', () => {
    renderRoutes(routes, '/');
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it('renders the not-found page for unknown routes', () => {
    renderRoutes(routes, '/nope');
    expect(screen.getByRole('heading', { name: /never came back/ })).toBeInTheDocument();
  });
});
