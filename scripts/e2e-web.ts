/**
 * Web E2E tests (D-24): serves the web export (dist/) on port 8090 and runs
 * Cypress against it. `npm run e2e:web` runs it inside `firebase
 * emulators:exec`, after the export and scripts/e2e-setup.ts.
 */
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';

const DIST = resolve('dist');
const PORT = 8090;
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
};

function serveDist(): Promise<Server> {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
    let file = join(DIST, path);
    // A single-page app: any other path gets index.html. Nothing outside dist/.
    if (!file.startsWith(DIST + sep) || !existsSync(file) || statSync(file).isDirectory()) {
      file = join(DIST, 'index.html');
    }
    response.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    });
    createReadStream(file).pipe(response);
  });
  return new Promise((done) => server.listen(PORT, '127.0.0.1', () => done(server)));
}

function runCypress(): Promise<number> {
  return new Promise((done) => {
    // shell: npx is a .cmd file on Windows.
    const child = spawn('npx', ['cypress', 'run'], { stdio: 'inherit', shell: true });
    child.on('exit', (code) => done(code ?? 1));
  });
}

async function main(): Promise<void> {
  if (!existsSync(join(DIST, 'index.html'))) {
    throw new Error('dist/ has no web export: run `npx expo export --platform web` first');
  }
  const server = await serveDist();
  console.log(`Web export served at http://127.0.0.1:${PORT}`);
  try {
    process.exitCode = await runCypress();
  } finally {
    server.close();
  }
}

main().catch((error: unknown) => {
  console.error((error as Error).message);
  process.exit(1);
});
