// Serves game/ to this computer only, for playing and for the screenshots. Usage: node tools/serve.ts [port]
import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const GAME = join(import.meta.dirname, '..', 'game');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

/** The file a request names, or null when it points outside game/. */
function fileFor(url: string): string | null {
  let path: string;
  try {
    path = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  } catch {
    return null;
  }
  const file = normalize(join(GAME, path.endsWith('/') ? `${path}index.html` : path));
  return file.startsWith(GAME + sep) ? file : null;
}

export function serveGame(port: number): Promise<Server> {
  const server = createServer(async (request, response) => {
    const file = fileFor(request.url ?? '/');
    try {
      if (!file) throw new Error('outside game/');
      const body = await readFile(file);
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
      response.end(body);
    } catch {
      response.writeHead(404, { 'content-type': 'text/plain' });
      response.end('Not found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}

if (import.meta.main) {
  const port = Number(process.argv[2] ?? 8080);
  try {
    await serveGame(port);
    console.log(`Moontow is ready: open http://localhost:${port} in a desktop browser. Ctrl+C stops it.`);
  } catch (problem) {
    console.error(`Could not listen on port ${port} (${(problem as Error).message}). Try another: node tools/serve.ts 8090`);
    process.exitCode = 1;
  }
}
