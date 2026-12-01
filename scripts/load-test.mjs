// Fills a running server with co-op raids and measures how quickly it still answers.
//
//   node scripts/load-test.mjs [url] [--rooms 10] [--players 6] [--seconds 180]
//
// Every bot types words and does its tasks; finished raids start again. Each bot is a guest, so
// point it at a test server, not one whose database you care about. Exits with 1 if anything
// went wrong or an answer to `time:sync` took 200 ms or more.
import { io } from 'socket.io-client';

const LIMIT_MS = 200;

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const at = args.indexOf(`--${name}`);
  return at === -1 ? fallback : Number(args[at + 1]);
};
const url = args[0] && !args[0].startsWith('--') ? args[0] : 'http://localhost:3000';
const rooms = option('rooms', 10);
const players = option('players', 6);
const seconds = option('seconds', 180);

const errors = [];
const times = [];
const totals = { words: 0, tasks: 0, taken: 0, fights: 0 };
const sockets = [];
let stopping = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const problem = (what) => errors.push(what);

const ask = (socket, event, payload = {}) =>
  new Promise((resolve) => {
    socket.timeout(5000).emit(event, payload, (timedOut, answer) => {
      if (timedOut) resolve({ ok: false, error: { code: 'TIMEOUT', message: event } });
      else resolve(answer);
    });
  });

async function connect() {
  const me = await fetch(`${url}/api/me`);
  if (!me.ok) throw new Error(`GET /api/me answered ${me.status}`);
  const cookie = me.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  const socket = io(url, {
    transports: ['websocket'],
    extraHeaders: { cookie },
    reconnection: false,
  });
  sockets.push(socket);
  await new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  socket.on('disconnect', (reason) => {
    if (!stopping) problem(`disconnected: ${reason}`);
  });
  socket.on('raid:error', (e) => problem(`raid:error ${e.code}`));
  return socket;
}

/** One player: types, does what is asked of it, and (the host) starts fights. */
function play(socket, isHost) {
  let snap = null;
  let restarting = false;
  const busy = new Set();

  socket.on('raid:state', (next) => {
    snap = next;
    if (isHost && (next.status === 'WON' || next.status === 'LOST') && !restarting) {
      restarting = true;
      totals.fights += 1;
      void (async () => {
        await sleep(2000);
        for (const event of ['raid:rematch', 'raid:start']) {
          if (stopping) return;
          const answer = await ask(socket, event);
          if (!answer.ok) problem(`${event}: ${answer.error.code} ${answer.error.message}`);
        }
        restarting = false;
      })();
    }
    const me = next.players.find((p) => p.playerId === next.you);
    if (next.status !== 'FIGHT' || !me || me.downed || me.frozen) return;
    for (const task of next.tasks) {
      const mine =
        task.assignee === next.you || (task.assignee === null && task.target !== next.you);
      const key = `${next.raidId}/${task.id}`;
      if (!mine || busy.has(key)) continue;
      busy.add(key);
      setTimeout(
        async () => {
          if (stopping) return;
          const answer = await ask(socket, 'raid:task', {
            raidId: next.raidId,
            taskId: task.id,
          });
          if (answer.ok) totals.tasks += 1;
          // a teammate was quicker, or the chef got there first: that is the game
          else if (answer.error.code === 'BAD_STATE') totals.taken += 1;
          else problem(`raid:task: ${answer.error.code}`);
        },
        1000 + Math.random() * 3000,
      );
    }
  });

  const typing = setInterval(
    () => {
      if (snap?.status !== 'FIGHT') return;
      totals.words += 1;
      socket.emit('raid:word', { raidId: snap.raidId, length: 3 + Math.floor(Math.random() * 6) });
    },
    700 + Math.random() * 400,
  );
  return () => clearInterval(typing);
}

async function room() {
  const host = await connect();
  const stops = [play(host, true)];
  const created = await ask(host, 'raid:create');
  if (!created.ok) throw new Error(`raid:create: ${created.error.message}`);
  const { code } = created.data;
  const team = [host];
  for (let i = 1; i < players; i++) {
    const socket = await connect();
    stops.push(play(socket, false));
    team.push(socket);
  }
  for (const socket of team) {
    const joined = await ask(socket, 'raid:join', { code });
    if (!joined.ok) throw new Error(`raid:join: ${joined.error.message}`);
  }
  const started = await ask(host, 'raid:start');
  if (!started.ok) throw new Error(`raid:start: ${started.error.message}`);
  return () => stops.forEach((stop) => stop());
}

async function measure(socket) {
  while (!stopping) {
    const sent = performance.now();
    const answer = await ask(socket, 'time:sync', { clientNow: Date.now() });
    if (answer.ok) times.push(performance.now() - sent);
    else problem(`time:sync: ${answer.error.code}`);
    await sleep(500);
  }
}

const percentile = (sorted, share) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? NaN;

async function main() {
  console.log(`${rooms} raids of ${players} for ${seconds} s against ${url}`);
  const probe = await connect();
  const stops = [];
  for (let i = 0; i < rooms; i++) stops.push(await room());
  console.log(`${sockets.length - 1} bots seated and fighting`);

  const measuring = measure(probe);
  await sleep(seconds * 1000);
  stopping = true;
  stops.forEach((stop) => stop());
  await measuring;

  const sorted = [...times].sort((a, b) => a - b);
  const max = sorted.at(-1) ?? NaN;
  console.log(
    `words ${totals.words}, tasks done ${totals.tasks}, tasks taken by others ${totals.taken}, ` +
      `fights finished ${totals.fights}`,
  );
  console.log(
    `time:sync over ${sorted.length} samples: median ${percentile(sorted, 0.5).toFixed(1)} ms, ` +
      `95th ${percentile(sorted, 0.95).toFixed(1)} ms, worst ${max.toFixed(1)} ms`,
  );
  const counted = new Map();
  for (const e of errors) counted.set(e, (counted.get(e) ?? 0) + 1);
  console.log(`errors: ${errors.length}`);
  for (const [what, n] of counted) console.log(`  ${n} × ${what}`);

  const passed = errors.length === 0 && sorted.length > 0 && max < LIMIT_MS;
  console.log(passed ? 'PASS' : `FAIL (no errors and under ${LIMIT_MS} ms expected)`);
  return passed ? 0 : 1;
}

let code = 1;
try {
  code = await main();
} catch (err) {
  console.error('Load test stopped:', err instanceof Error ? err.message : err);
}
stopping = true;
for (const socket of sockets) socket.disconnect();
process.exit(code);
