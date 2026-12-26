// Builds the self-contained Windows x64 zip from the built app: npm run package:offline
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..');
const stageRoot = path.join(repo, 'release', 'stage');
const stage = path.join(stageRoot, 'sushi-racer');
const server = path.join(repo, 'apps', 'server');

if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Run on Windows x64');

fs.rmSync(stageRoot, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });

function copy(rel, filter) {
  fs.cpSync(path.join(repo, rel), path.join(stage, rel), { recursive: true, filter });
}

// built app
for (const rel of [
  'apps/server/package.json',
  'apps/server/dist',
  'apps/server/prisma/schema.prisma',
  'apps/server/prisma/migrations',
  'apps/server/prisma/passages.json',
  'apps/server/prisma/snippets.json',
  'apps/web/dist',
]) {
  copy(rel);
}

// admin scripts bundled to plain JavaScript, so tsx is not needed at runtime
process.chdir(server);
const { build } = await import(
  pathToFileURL(path.join(repo, 'node_modules', 'tsup', 'dist', 'index.js')).href
);
await build({
  config: false,
  entry: [
    'src/scripts/seed.ts',
    'src/scripts/resetPassword.ts',
    'src/scripts/promoteAdmin.ts',
    'src/scripts/backup.ts',
  ],
  outDir: path.join(stage, 'apps', 'server', 'dist', 'scripts'),
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  noExternal: ['@sushi/shared'],
  splitting: false,
  clean: false,
  silent: true,
});
process.chdir(here);

// runtime node_modules: the dependency tree of what the server and Prisma CLI load
function resolvePackage(fromDir, name) {
  for (let dir = fromDir; ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, 'node_modules', name);
    if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate;
    if (dir === repo || dir === path.dirname(dir)) return null;
  }
}
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const serverPkg = readJson(path.join(server, 'package.json'));
const roots = [...Object.keys(serverPkg.dependencies), 'prisma'].filter(
  (name) => !name.startsWith('@sushi/'),
);
const packages = new Set();
function visit(fromDir, name, required) {
  const dir = resolvePackage(fromDir, name);
  if (!dir) {
    if (required) throw new Error(`Missing dependency ${name} (needed from ${fromDir})`);
    return;
  }
  if (packages.has(dir)) return;
  packages.add(dir);
  const pkg = readJson(path.join(dir, 'package.json'));
  const optional = pkg.optionalDependencies ?? {};
  for (const dep of Object.keys(pkg.dependencies ?? {})) visit(dir, dep, !(dep in optional));
  for (const dep of Object.keys(optional)) visit(dir, dep, false);
  for (const dep of Object.keys(pkg.peerDependencies ?? {})) {
    if (!pkg.peerDependenciesMeta?.[dep]?.optional) visit(dir, dep, false);
  }
}
for (const name of roots) visit(server, name, true);
for (const dir of packages) {
  copy(
    path.relative(repo, dir),
    (src) => !path.relative(dir, src).split(path.sep).includes('node_modules'),
  );
}
// the generated Prisma client, Windows engine only
copy('node_modules/.prisma/client', (src) => !/debian|\.tmp\d*$/.test(path.basename(src)));

// Node runtime, launcher, settings, instructions
fs.mkdirSync(path.join(stage, 'node'));
fs.copyFileSync(process.execPath, path.join(stage, 'node', 'node.exe'));

const write = (rel, text) =>
  fs.writeFileSync(path.join(stage, rel), text.replace(/\r?\n/g, '\r\n'));
fs.copyFileSync(path.join(here, 'launch.mjs'), path.join(stage, 'launch.mjs'));
write('README-OFFLINE.txt', fs.readFileSync(path.join(here, 'README-OFFLINE.txt'), 'utf8'));
write(
  'apps/server/.env',
  [
    'NODE_ENV=production',
    'HOST=0.0.0.0',
    'PORT=3000',
    'DATABASE_URL="file:./sushi.db"',
    'COOKIE_SECURE=false',
    'TRUST_PROXY=false',
    'LOG_LEVEL=info',
    '# computers that may open the control room, e.g. 127.0.0.1,::1,192.168.1.0/24 (empty = any)',
    'ADMIN_ALLOWED_IPS=',
    '# extra page addresses allowed to call the server (its own always is)',
    'ALLOWED_ORIGINS=',
    '# names and addresses players type to reach the server, e.g. 192.168.1.20,localhost (empty = any)',
    'ALLOWED_HOSTS=',
    '',
  ].join('\n'),
);
const bat = (command, title) =>
  [
    '@echo off',
    `title ${title}`,
    `"%~dp0node\\node.exe" "%~dp0launch.mjs" ${command} %*`,
    'echo.',
    'pause',
    '',
  ].join('\n');
write('start-server.bat', bat('start', 'Sushi Racer'));
write('reset-password.bat', bat('reset-password', 'Sushi Racer - reset password'));
write('admin-promote.bat', bat('admin-promote', 'Sushi Racer - make an administrator'));
write('backup.bat', bat('backup', 'Sushi Racer - backup'));

// safety net: no databases in the package
let files = 0;
let longest = '';
for (const entry of fs.readdirSync(stage, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  files += 1;
  const rel = path.relative(stageRoot, path.join(entry.parentPath, entry.name));
  if (rel.length > longest.length) longest = rel;
  if (/\.(db|db-wal|db-shm|db-journal)$/.test(entry.name)) {
    throw new Error(`Database in package: ${rel}`);
  }
}

const outDir = path.join(repo, 'release');
const zip = path.join(outDir, 'sushi-racer-offline-win-x64.zip');
fs.mkdirSync(outDir, { recursive: true });
fs.rmSync(zip, { force: true });
// Windows' own bsdtar writes zip files (GNU tar from Git Bash cannot)
const tar = path.join(process.env.SystemRoot, 'System32', 'tar.exe');
const result = spawnSync(tar, ['-a', '-c', '-f', zip, '-C', stageRoot, 'sushi-racer'], {
  stdio: 'inherit',
});
if (result.status !== 0) throw new Error('zip failed');
// the checksum travels with the zip, so whoever carries it into the network can check it
const sha256 = createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
fs.writeFileSync(
  `${zip}.sha256`,
  `${sha256}  ${path.basename(zip)}
`,
);
console.log(`packages: ${packages.size}, files: ${files}`);
console.log(`longest path in zip (${longest.length}): ${longest}`);
console.log(`${zip}  ${(fs.statSync(zip).size / 1024 / 1024).toFixed(1)} MB`);
console.log(`SHA256 ${sha256}  (also in ${path.basename(zip)}.sha256)`);
