import type { ReactElement, ReactNode } from 'react';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { PrefsProvider } from '../context/PrefsContext';
import { ToastProvider } from '../components/ui/Toast';

export function Providers({ children }: { children: ReactNode }) {
  return (
    <PrefsProvider>
      <ToastProvider>{children}</ToastProvider>
    </PrefsProvider>
  );
}

export function renderWithProviders(ui: ReactElement) {
  return render(<Providers>{ui}</Providers>);
}

export function renderRoutes(routes: RouteObject[], path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return {
    router,
    ...render(
      <Providers>
        <RouterProvider router={router} />
      </Providers>,
    ),
  };
}
