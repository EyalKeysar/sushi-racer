/** Feats and what they unlock. A player has one when `stats[stat] >= atLeast`. */

/** Numbers about one account, all taken from stored results. */
export interface PlayerStats {
  /** finished public and private races */
  finishedRaces: number;
  /** public and private races won against at least one other racer */
  wins: number;
  /** best ranked WPM */
  bestWpm: number;
  /** 1 after a finish with 100% accuracy on 200 characters or more */
  spotless: number;
  /** the longest run of Daily Specials on days in a row */
  dailyStreak: number;
  /** private Sudden Death races won against at least one other racer */
  suddenWins: number;
  /** finished Whiteout texts */
  whiteout: number;
  /** finished code snippets */
  codeFinishes: number;
  /** longest Endless Belt run, in seconds */
  endlessBest: number;
  senseiLessons: number;
  bossWins: number;
  /** highest Belt Defense wave cleared */
  defenseBest: number;
  /** 1 after a flawless Defense game of five waves or more */
  defenseFlawless: number;
  raidWins: number;
  /** 1 after a raid won with nobody downed */
  raidClean: number;
  /** teammates rescued or revived */
  rescues: number;
  runWins: number;
  /** finished solo practice races */
  practiceFinishes: number;
  /** finishes with 100% accuracy on 200 characters or more, counted */
  spotlessRaces: number;
}

export const NO_STATS: Readonly<PlayerStats> = {
  finishedRaces: 0,
  wins: 0,
  bestWpm: 0,
  spotless: 0,
  dailyStreak: 0,
  suddenWins: 0,
  whiteout: 0,
  codeFinishes: 0,
  endlessBest: 0,
  senseiLessons: 0,
  bossWins: 0,
  defenseBest: 0,
  defenseFlawless: 0,
  raidWins: 0,
  raidClean: 0,
  rescues: 0,
  runWins: 0,
  practiceFinishes: 0,
  spotlessRaces: 0,
};

export const SPOTLESS_MIN_CHARS = 200;
export const FLAWLESS_MIN_WAVE = 5;

export interface Achievement {
  id: string;
  name: string;
  description: string;
  stat: keyof PlayerStats;
  atLeast: number;
  /** `<slot>:<name>` */
  reward: string;
}

type Row = [string, string, string, keyof PlayerStats, number, string];

const ROWS: Row[] = [
  ['first-bite', 'First Bite', 'Finish a race', 'finishedRaces', 1, 'plate:green'],
  ['regular', 'Regular Customer', 'Finish 25 races', 'finishedRaces', 25, 'belt:red'],
  ['favourite', 'House Favourite', 'Finish 200 races', 'finishedRaces', 200, 'belt:gold'],
  ['quick-roll', 'Quick Roll', 'Reach 60 WPM', 'bestWpm', 60, 'skin:dragon-roll'],
  ['lightning', 'Lightning Maki', 'Reach 90 WPM', 'bestWpm', 90, 'trail:lightning'],
  ['blur', 'Blur', 'Reach 120 WPM', 'bestWpm', 120, 'skin:rainbow-nigiri'],
  ['spotless', 'Spotless', '100% accuracy on 200+ characters', 'spotless', 1, 'plate:pearl'],
  ['podium', 'Podium Chef', 'Win 10 races', 'wins', 10, 'accessory:chef-hat'],
  ['daily-7', 'Daily Regular', '7 Daily Specials in a row', 'dailyStreak', 7, 'belt:sakura'],
  ['last-bite', 'Last Bite', 'Win a Sudden Death room', 'suddenWins', 1, 'skin:flame-tuna'],
  ['mist', 'Through the Mist', 'Finish a Whiteout fog text', 'whiteout', 1, 'skin:ghost-nigiri'],
  ['outrun', 'Outrun', 'Survive Endless Belt 3 minutes', 'endlessBest', 180, 'trail:rocket'],
  ['compiled', 'Compiled', 'Finish 10 code snippets', 'codeFinishes', 10, 'belt:terminal'],
  ['pupil', 'Star Pupil', 'Complete 5 Sensei lessons', 'senseiLessons', 5, 'accessory:headband'],
  ['fears', 'Face Your Fears', 'Win 3 boss fights', 'bossWins', 3, 'skin:shadow-roll'],
  ['wall', 'The Wall', 'Clear Belt Defense wave 10', 'defenseBest', 10, 'plate:jade'],
  ['fortress', 'Fortress', 'Clear Belt Defense wave 25', 'defenseBest', 25, 'skin:golden-gunkan'],
  [
    'untouched',
    'Untouched',
    'A flawless Defense game of 5+ waves',
    'defenseFlawless',
    1,
    'emote:too-easy',
  ],
  ['chef-down', 'Order Up', 'Defeat the Hungry Chef', 'raidWins', 1, 'skin:chef-special'],
  ['no-crumbs', 'No Crumbs Left', 'Win a raid with nobody downed', 'raidClean', 1, 'trail:stars'],
  ['lifeguard', 'Lifeguard', 'Rescue or revive 10 teammates', 'rescues', 10, 'emote:got-you'],
  ['omakase', 'Omakase Master', 'Win a Sushi Run', 'runWins', 1, 'accessory:crown'],
  ['local-legend', 'Local Legend', 'Finish 500 races', 'finishedRaces', 500, 'belt:ocean'],
  ['head-chef', 'Head Chef', 'Win 50 races', 'wins', 50, 'accessory:bow'],
  ['sound-barrier', 'Sound Barrier', 'Reach 150 WPM', 'bestWpm', 150, 'trail:comet'],
  ['warm-up', 'Warm-Up Lap', 'Finish 10 practice races', 'practiceFinishes', 10, 'plate:sky'],
  [
    'perfectionist',
    'Perfectionist',
    '100% accuracy on 200+ characters, 10 times',
    'spotlessRaces',
    10,
    'skin:crystal-nigiri',
  ],
  [
    'daily-30',
    'Devoted Diner',
    '30 Daily Specials in a row',
    'dailyStreak',
    30,
    'accessory:sakura-pin',
  ],
  ['black-belt', 'Black Belt', 'Complete 25 Sensei lessons', 'senseiLessons', 25, 'belt:black'],
  ['fearless', 'Fearless', 'Win 10 boss fights', 'bossWins', 10, 'trail:embers'],
  ['full-stack', 'Full Stack', 'Finish 50 code snippets', 'codeFinishes', 50, 'trail:bubbles'],
  ['long-haul', 'Long Haul', 'Survive Endless Belt 5 minutes', 'endlessBest', 300, 'skin:onigiri'],
  ['brigade', 'Kitchen Brigade', 'Defeat the Hungry Chef 5 times', 'raidWins', 5, 'plate:copper'],
  ['tasting-menu', 'Tasting Menu', 'Win 3 Sushi Runs', 'runWins', 3, 'skin:temaki'],
];

export const ACHIEVEMENTS: readonly Achievement[] = ROWS.map(
  ([id, name, description, stat, atLeast, reward]) => ({
    id,
    name,
    description,
    stat,
    atLeast,
    reward,
  }),
);

export const achievementById = (id: string) => ACHIEVEMENTS.find((a) => a.id === id) ?? null;

/** The ids of every achievement these numbers earn. */
export function earnedBy(stats: PlayerStats): string[] {
  return ACHIEVEMENTS.filter((a) => stats[a.stat] >= a.atLeast).map((a) => a.id);
}

/** GET /api/achievements (guests get nothing earned and zeros) */
export interface AchievementsDTO {
  earned: Array<{ id: string; createdAt: string }>;
  stats: PlayerStats;
}
