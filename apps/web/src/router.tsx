import type { ComponentType } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { PageLoading } from './components/layout/PageLoading';
import { HomePage } from './routes/HomePage';
import { PracticePage } from './routes/PracticePage';
import { RacePage } from './routes/RacePage';
import { RoomPage } from './routes/RoomPage';
import { LoginPage } from './routes/LoginPage';
import { SignupPage } from './routes/SignupPage';
import { NotFoundPage } from './routes/NotFoundPage';
import { RouteError } from './routes/RouteError';

/**
 * R14 – a page loaded only when it is first opened. `load` imports its module; `name` is the
 * component it exports.
 */
function later<M extends Record<string, unknown>>(
  path: string,
  load: () => Promise<M>,
  name: keyof M & string,
): RouteObject {
  return {
    path,
    lazy: async () => ({ Component: (await load())[name] as ComponentType }),
  };
}

const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [later('/dev/sushi', () => import('./routes/DevSushiPage'), 'DevSushiPage')]
  : [];

/** every page; `routes` puts them inside the app shell */
export const pages: RouteObject[] = [
  ...devRoutes,
  // what most players open first comes in the main bundle
  { path: '/', element: <HomePage /> },
  { path: '/practice', element: <PracticePage /> },
  { path: '/race', element: <RacePage /> },
  { path: '/r/:code', element: <RoomPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/signup', element: <SignupPage /> },
  // everything else when it is opened
  later('/play', () => import('./routes/PlayPage'), 'PlayPage'),
  later('/daily', () => import('./routes/DailyPage'), 'DailyPage'),
  later('/endless', () => import('./routes/EndlessPage'), 'EndlessPage'),
  later('/admin', () => import('./routes/AdminPage'), 'AdminPage'),
  later('/studio', () => import('./routes/StudioPage'), 'StudioPage'),
  later('/sensei', () => import('./routes/SenseiPage'), 'SenseiPage'),
  later('/boss', () => import('./routes/BossPage'), 'BossPage'),
  later('/defense', () => import('./routes/DefensePage'), 'DefensePage'),
  later('/run', () => import('./routes/run/RunPage'), 'RunPage'),
  later('/raid', () => import('./routes/RaidLobbyPage'), 'RaidLobbyPage'),
  later('/raid/:code', () => import('./routes/RaidPage'), 'RaidPage'),
  later('/themes/studio', () => import('./routes/ThemeStudioPage'), 'ThemeStudioPage'),
  later('/wardrobe', () => import('./routes/WardrobePage'), 'WardrobePage'),
  later('/achievements', () => import('./routes/AchievementsPage'), 'AchievementsPage'),
  later('/account', () => import('./routes/AccountPage'), 'AccountPage'),
  later('/u/:username', () => import('./routes/ProfilePage'), 'ProfilePage'),
  later('/leaderboard', () => import('./routes/LeaderboardPage'), 'LeaderboardPage'),
  { path: '*', element: <NotFoundPage /> },
];

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    // shown while the first page of a visit loads
    hydrateFallbackElement: <PageLoading />,
    children: [
      {
        // R09 – a page that crashes is replaced by RouteError; the header and footer stay
        errorElement: <RouteError />,
        children: pages,
      },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
