// Docker health check: exits with 0 while the server and its database answer.
import http from 'node:http';

// with ALLOWED_HOSTS set, the server answers only to those names, so ask for the first one
const host = (process.env.ALLOWED_HOSTS ?? '').split(',')[0].trim() || '127.0.0.1';
const port = process.env.PORT || 3000;

http
  .get({ host: '127.0.0.1', port, path: '/api/health', headers: { host }, timeout: 4000 }, (res) =>
    process.exit(res.statusCode === 200 ? 0 : 1),
  )
  .on('timeout', () => process.exit(1))
  .on('error', () => process.exit(1));
