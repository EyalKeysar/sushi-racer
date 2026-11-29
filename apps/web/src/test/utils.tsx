import type { ReactElement, ReactNode } from 'react';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import type { Identity } from '@sushi/shared';
import { PrefsProvider } from '../context/PrefsContext';
import { IdentityProvider } from '../context/IdentityContext';
import { ToastProvider } from '../components/ui/Toast';

export const TEST_GUEST: Identity = {
  kind: 'guest',
  id: 'guest-1',
  displayName: 'Guest Wasabi 482',
  sushi: 'salmon-nigiri',
};

export function Providers({
  children,
  identity = TEST_GUEST,
  isAdmin = false,
}: {
  children: ReactNode;
  identity?: Identity;
  isAdmin?: boolean;
}) {
  return (
    <PrefsProvider>
      <IdentityProvider initial={identity} initialAdmin={isAdmin}>
        <ToastProvider>{children}</ToastProvider>
      </IdentityProvider>
    </PrefsProvider>
  );
}

export function renderWithProviders(ui: ReactElement) {
  return render(<Providers>{ui}</Providers>);
}

export function renderRoutes(
  routes: RouteObject[],
  path: string,
  who: { identity?: Identity; isAdmin?: boolean } = {},
) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return {
    router,
    ...render(
      <Providers {...who}>
        <RouterProvider router={router} />
      </Providers>,
    ),
  };
}

/** Minimal fetch mock: map "METHOD path" (or just path) to a JSON body or a function. */
export function mockFetch(routes: Record<string, unknown | ((body: unknown) => unknown)>) {
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input.toString();
    const method = init?.method ?? 'GET';
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    const bare = path.split('?')[0] ?? path;
    const key = [`${method} ${path}`, `${method} ${bare}`, path, bare].find((k) => k in routes);
    if (!key)
      return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'x' } }), {
        status: 404,
      });
    const handler = routes[key];
    const body = init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined;
    const data =
      typeof handler === 'function' ? (handler as (b: unknown) => unknown)(body) : handler;
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };
}
