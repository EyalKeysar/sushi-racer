import { createBrowserRouter, type RouteObject } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { HomePage } from './routes/HomePage';
import { PlayPage } from './routes/PlayPage';
import { DailyPage } from './routes/DailyPage';
import { EndlessPage } from './routes/EndlessPage';
import { AdminPage } from './routes/AdminPage';
import { StudioPage } from './routes/StudioPage';
import { SenseiPage } from './routes/SenseiPage';
import { BossPage } from './routes/BossPage';
import { DefensePage } from './routes/DefensePage';
import { RaidPage } from './routes/RaidPage';
import { RaidLobbyPage } from './routes/RaidLobbyPage';
import { RunPage } from './routes/run/RunPage';
import { ThemeStudioPage } from './routes/ThemeStudioPage';
import { WardrobePage } from './routes/WardrobePage';
import { AchievementsPage } from './routes/AchievementsPage';
import { PracticePage } from './routes/PracticePage';
import { RacePage } from './routes/RacePage';
import { RoomPage } from './routes/RoomPage';
import { LoginPage } from './routes/LoginPage';
import { AccountPage } from './routes/AccountPage';
import { SignupPage } from './routes/SignupPage';
import { ProfilePage } from './routes/ProfilePage';
import { LeaderboardPage } from './routes/LeaderboardPage';
import { NotFoundPage } from './routes/NotFoundPage';
import { RouteError } from './routes/RouteError';
import { DevSushiPage } from './routes/DevSushiPage';

const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [{ path: '/dev/sushi', element: <DevSushiPage /> }]
  : [];

/** every page; `routes` puts them inside the app shell */
export const pages: RouteObject[] = [
  ...devRoutes,
  { path: '/', element: <HomePage /> },
  { path: '/play', element: <PlayPage /> },
  { path: '/daily', element: <DailyPage /> },
  { path: '/endless', element: <EndlessPage /> },
  { path: '/admin', element: <AdminPage /> },
  { path: '/studio', element: <StudioPage /> },
  { path: '/sensei', element: <SenseiPage /> },
  { path: '/boss', element: <BossPage /> },
  { path: '/defense', element: <DefensePage /> },
  { path: '/run', element: <RunPage /> },
  { path: '/raid', element: <RaidLobbyPage /> },
  { path: '/raid/:code', element: <RaidPage /> },
  { path: '/themes/studio', element: <ThemeStudioPage /> },
  { path: '/wardrobe', element: <WardrobePage /> },
  { path: '/achievements', element: <AchievementsPage /> },
  { path: '/practice', element: <PracticePage /> },
  { path: '/race', element: <RacePage /> },
  { path: '/r/:code', element: <RoomPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/signup', element: <SignupPage /> },
  { path: '/account', element: <AccountPage /> },
  { path: '/u/:username', element: <ProfilePage /> },
  { path: '/leaderboard', element: <LeaderboardPage /> },
  { path: '*', element: <NotFoundPage /> },
];

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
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
