// Runs the extracted package with no system Node on PATH and a dead proxy, then exercises it.
// Usage: node scripts/package-offline/verify.mjs <extractedPackageDir> <repoRoot>
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(process.argv[2]);
const require = createRequire(path.join(path.resolve(process.argv[3]), 'apps/server/package.json'));
const { io } = require('socket.io-client');
const port = 3098;
const base = `http://localhost:${port}`;
const system32 = path.join(process.env.SystemRoot, 'System32');
const dead = 'http://127.0.0.1:9';
const env = {
  SystemRoot: process.env.SystemRoot,
  ComSpec: process.env.ComSpec,
  TEMP: process.env.TEMP,
  TMP: process.env.TMP,
  USERPROFILE: path.join(dir, '..', 'empty-profile'), // no cached Prisma downloads
  LOCALAPPDATA: path.join(dir, '..', 'empty-profile', 'local'),
  APPDATA: path.join(dir, '..', 'empty-profile', 'roaming'),
  Path: system32,
  HTTP_PROXY: dead,
  HTTPS_PROXY: dead,
  PRISMA_ENGINES_MIRROR: dead,
  PORT: String(port),
};

let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? `  (${extra})` : ''}`);
  if (!ok && process.env.GITHUB_ACTIONS) {
    console.log(`::error::${name} ${extra}`.replace(/\r?\n/g, '%0A'));
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bat = (file) => ['/d', '/s', '/c', `""${path.join(dir, file)}"`];
const batOpts = { env, cwd: process.env.SystemRoot, windowsVerbatimArguments: true };

function startServer() {
  const [d, s, c, cmd] = bat('start-server.bat');
  const child = spawn(env.ComSpec, [d, s, c, `${cmd}"`], batOpts);
  const out = { text: '' };
  child.stdout.on('data', (b) => (out.text += b));
  child.stderr.on('data', (b) => (out.text += b));
  return { child, out };
}
const stop = (child) =>
  spawnSync(path.join(system32, 'taskkill.exe'), ['/pid', child.pid, '/t', '/f']);
async function waitHealthy(out) {
  for (let i = 0; i < 120; i += 1) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) return await r.json();
    } catch {
      /* not up yet */
    }
    await sleep(500);
  }
  throw new Error(`server did not start:\n${out.text}`);
}
function runBat(file, args = '', input = '') {
  const cmd = `""${path.join(dir, file)}" ${args}"`;
  const r = spawnSync(env.ComSpec, ['/d', '/s', '/c', cmd], {
    ...batOpts,
    input,
    encoding: 'utf8',
    timeout: 60_000,
  });
  return `${r.stdout}${r.stderr}`;
}
/** runs a .bat file and types each answer when its question appears */
function answerPrompts(file, answers) {
  return new Promise((resolve) => {
    const cmd = `""${path.join(dir, file)}""`;
    const child = spawn(env.ComSpec, ['/d', '/s', '/c', cmd], batOpts);
    let text = '';
    const pending = [...answers];
    let closing = false;
    child.stdout.on('data', (b) => {
      text += b;
      while (pending.length && text.includes(pending[0][0])) {
        child.stdin.write(`${pending.shift()[1]}\r\n`);
      }
      if (text.includes('Press any key') && !closing) {
        closing = true;
        child.stdin.end('\r\n');
      }
    });
    const timer = setTimeout(() => stop(child), 30_000);
    child.on('close', () => {
      clearTimeout(timer);
      resolve(text);
    });
  });
}
const cookieOf = (res) =>
  res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
const post = (url, body, cookie = '') =>
  fetch(base + url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });

const user = 'zip_tester';
const secrets = [0, 1, 2].map(() => `T!${randomBytes(9).toString('hex')}`);
let server = startServer();
try {
  const health = await waitHealthy(server.out);
  check('first start: migrations, seed and server', true, JSON.stringify(health));
  check(
    'database created in the package',
    fs.existsSync(path.join(dir, 'apps/server/prisma/sushi.db')),
  );
  check('startup shows address', server.out.text.includes(`http://localhost:${port}`));

  const html = await (await fetch(`${base}/`)).text();
  const assets = [...html.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
  let assetsOk = assets.length >= 3;
  const external = [];
  for (const a of assets) {
    const r = await fetch(base + a);
    const body = await r.text();
    if (!r.ok) assetsOk = false;
    external.push(...(body.match(/(?:url\(|@import |src=|href=)["']?https?:\/\/[^"')\s]+/g) ?? []));
    for (const m of body.matchAll(/url\((\/assets\/[^)]+\.woff2)\)/g)) {
      if (!(await fetch(base + m[1])).ok) assetsOk = false;
    }
  }
  check('web page, scripts, styles and fonts load', assetsOk, `${assets.length} top-level assets`);
  check('no external resource links', external.length === 0, external.join(' '));
  check('deep link serves the app', (await fetch(`${base}/leaderboard`)).ok);

  const passage = await (await fetch(`${base}/api/passages/random`)).json();
  check('passages seeded', JSON.stringify(passage).includes('"text"'));
  const code = await (await fetch(`${base}/api/passages/random?kind=code`)).json();
  check('code snippets seeded', code.passage?.kind === 'code');

  const signup = await post('/api/auth/signup', { username: user, password: secrets[0] });
  check('sign up', signup.ok, String(signup.status));
  const cookie = cookieOf(signup);

  // a full public race against bots over the socket
  const socket = io(base, { transports: ['websocket'], extraHeaders: { cookie } });
  const result = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('race timed out')), 60_000);
    let done = false;
    const onState = (st) => {
      if (done || st.status !== 'RACING') return;
      done = true;
      const n = st.passage.text.length;
      setTimeout(() => {
        socket.emit(
          'race:finish',
          { raceId: st.raceId, totalKeystrokes: n, correctKeystrokes: n },
          (r) => {
            clearTimeout(timer);
            resolve(r);
          },
        );
      }, 1500);
    };
    socket.on('race:state', onState);
    socket.on('connect', () => socket.emit('queue:join', {}, (r) => r.ok && onState(r.data)));
  });
  check('public race over websocket finishes', result.ok === true, JSON.stringify(result));
  socket.close();
  await sleep(1500);
  const profile = await (await fetch(`${base}/api/users/${user}`)).text();
  check(
    'race result saved to profile',
    /"races[a-zA-Z]*":\s*1/.test(profile),
    profile.slice(0, 160),
  );

  const second = runBat('start-server.bat');
  check('second start explains the port is busy', second.includes('already in use'));

  const backup = runBat('backup.bat');
  check('backup.bat', backup.includes('Backup written'), backup.split('\n')[0].trim());

  const asAdmin = () => fetch(`${base}/api/admin/server`, { headers: { cookie } });
  check('admin pages hidden from a player', (await asAdmin()).status === 404);
  const promoted = runBat('admin-promote.bat', user);
  check('admin-promote.bat with a name', promoted.includes(`${user} is now an admin`));
  const info = await asAdmin();
  check('admin request works after promotion', info.ok, String(info.status));
  const adminBackup = await post('/api/admin/backup', {}, cookie);
  const { file = '' } = await adminBackup.json();
  check(
    'control room backup lands in apps/server/backups',
    path.dirname(file) === path.join(dir, 'apps', 'server', 'backups') && fs.existsSync(file),
    file,
  );
  const backups = fs.readdirSync(path.join(dir, 'apps', 'server', 'backups'));
  check('backup.bat wrote to the same folder', backups.length >= 2, backups.join(', '));
  const asked = await answerPrompts('admin-promote.bat', [['Username:', user]]);
  check('admin-promote.bat asks for the name', asked.includes('is now an admin'));

  const piped = `${secrets[1]}\r\n${secrets[1]}\r\n`;
  const reset = runBat('reset-password.bat', user, piped);
  check('reset-password.bat with a name, password piped', reset.includes('Password reset for'));
  check('the password is not echoed', !reset.includes(secrets[1]));
  check(
    'old session signed out',
    !(await (await fetch(`${base}/api/me`, { headers: { cookie } })).text()).includes(user),
  );

  // interactive prompts, as when the file is double-clicked
  const answered = await answerPrompts('reset-password.bat', [
    ['Username:', user],
    ['New password:', secrets[2]],
    ['Type it again:', secrets[2]],
  ]);
  check('reset-password.bat with prompts', answered.includes('Password reset for'));

  const pid = spawnSync(path.join(system32, 'netstat.exe'), ['-ano', '-p', 'TCP'], {
    encoding: 'utf8',
  })
    .stdout.split('\n')
    .map((l) => l.trim().split(/\s+/));
  const serverPid = pid.find((p) => p[1]?.endsWith(`:${port}`) && p[3] === 'LISTENING')?.[4];
  const outbound = pid.filter(
    (p) => p[4] === serverPid && p[3] !== 'LISTENING' && !/^(127\.|0\.0\.0\.0|\[::)/.test(p[2]),
  );
  check('server has no outbound connections', Boolean(serverPid) && outbound.length === 0);
  // not WMIC: newer Windows versions no longer have it
  const image = String(
    spawnSync(
      path.join(system32, 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
      ['-NoProfile', '-Command', `(Get-Process -Id ${serverPid}).Path`],
      { encoding: 'utf8' },
    ).stdout,
  );
  check('server runs on the bundled node.exe', image.includes(path.join(dir, 'node', 'node.exe')));

  stop(server.child);
  await sleep(1500);
  server = startServer();
  await waitHealthy(server.out);
  const login = await post('/api/auth/login', { username: user, password: secrets[2] });
  check('restart keeps data; new password works', login.ok, String(login.status));
  check('no errors in server output', !/"level":"error"|Error:/.test(server.out.text));
} catch (err) {
  check('run', false, err.stack);
  console.log(server.out.text);
} finally {
  stop(server.child);
}
console.log(failures ? `${failures} check(s) failed` : 'All checks passed');
process.exit(failures ? 1 : 0);
