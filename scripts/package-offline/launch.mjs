// Starts Sushi Racer from the offline package: prepare the database, then run the server.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.join(root, 'apps', 'server');
const prismaCli = path.join(root, 'node_modules', 'prisma', 'build', 'index.js');

process.chdir(serverDir);
if (existsSync('.env')) process.loadEnvFile('.env');
process.env.CHECKPOINT_DISABLE = '1'; // no Prisma version check over the network
process.env.PRISMA_HIDE_UPDATE_MESSAGE = '1';
// R12 – keep the log after this window closes (logs/sushi-racer-<date>.log, 14 days)
process.env.LOG_FILE ||= path.join(root, 'logs', 'sushi-racer.log');

const serverFile = (...parts) => path.join(serverDir, ...parts);
const load = (...parts) => import(pathToFileURL(serverFile(...parts)).href);

function run(args) {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (result.status !== 0) throw new Error('Database setup failed (see the messages above).');
}

function portIsFree(port, host) {
  return new Promise((resolve) => {
    const probe = createServer()
      .once('error', () => resolve(false))
      .once('listening', () => probe.close(() => resolve(true)));
    probe.listen(port, host);
  });
}

async function start() {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '0.0.0.0';
  if (!(await portIsFree(port, host))) {
    throw new Error(
      `Port ${port} is already in use. Sushi Racer may already be running.\n` +
        'Close the other window, or change PORT in apps\\server\\.env',
    );
  }

  console.log('Preparing the database...');
  run([prismaCli, 'migrate', 'deploy', '--schema', serverFile('prisma', 'schema.prisma')]);
  run([serverFile('dist', 'scripts', 'seed.js')]);

  const lan = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
    .map((a) => `http://${a.address}:${port}`);
  console.log('\n  Sushi Racer');
  console.log(`  On this computer:    http://localhost:${port}`);
  for (const url of lan) console.log(`  Others on the LAN:   ${url}`);
  console.log('\n  Keep this window open. Press Ctrl+C to stop.\n');

  await serve();
}

/** restarts after a crash, at most this many times in RESTART_WINDOW_MS */
const MAX_RESTARTS = 5;
const RESTART_WINDOW_MS = 10 * 60 * 1000;

/** Runs the server as a child process and starts it again if it crashes. */
function serve() {
  let stopping = false;
  const crashes = [];
  // Ctrl+C reaches the server too; it shuts down by itself and this window follows
  process.on('SIGINT', () => {
    stopping = true;
  });
  return new Promise((resolve) => {
    const launch = () => {
      const child = spawn(process.execPath, [serverFile('dist', 'index.js')], { stdio: 'inherit' });
      child.on('exit', (code) => {
        if (stopping || code === 0) return resolve();
        const now = Date.now();
        crashes.push(now);
        while (crashes.length && now - crashes[0] > RESTART_WINDOW_MS) crashes.shift();
        if (crashes.length > MAX_RESTARTS) {
          console.error('\nThe server keeps stopping. See the messages above.');
          process.exitCode = 1;
          return resolve();
        }
        console.error(`\nThe server stopped (code ${code}). Starting it again in 2 seconds...\n`);
        setTimeout(launch, 2000);
      });
    };
    launch();
  });
}

async function resetPassword(args) {
  let [username, password] = args;
  if (!username || !password) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    username = (await rl.question('Username: ')).trim();
    password = await rl.question('New password: ');
    rl.close();
  }
  process.argv = [process.argv[0], 'resetPassword', username, password];
  await load('dist', 'scripts', 'resetPassword.js');
}

async function adminPromote(args) {
  let [username] = args;
  if (!username) {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    username = (await rl.question('Username: ')).trim();
    rl.close();
  }
  process.argv = [process.argv[0], 'promoteAdmin', username];
  await load('dist', 'scripts', 'promoteAdmin.js');
}

const [command = 'start', ...args] = process.argv.slice(2);
try {
  if (command === 'start') await start();
  else if (command === 'reset-password') await resetPassword(args);
  else if (command === 'admin-promote') await adminPromote(args);
  else if (command === 'backup') await load('dist', 'scripts', 'backup.js');
  else throw new Error(`Unknown command: ${command}`);
} catch (err) {
  console.error(`\n${err instanceof Error ? err.message : err}`);
  process.exitCode = 1;
}
