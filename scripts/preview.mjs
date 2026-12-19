import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { PUBLIC_PAGES } from './build.mjs';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const defaultDistDir = path.join(appRoot, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.js': 'text/javascript; charset=utf-8',
  '.ico': 'image/x-icon',
};

const canonicalRedirects = new Map();
for (const { routePath, src } of PUBLIC_PAGES) {
  if (routePath !== '/') canonicalRedirects.set(routePath.slice(0, -1), routePath);
  canonicalRedirects.set('/' + src, routePath);
}

function resolveFilePath(rootDir, pathname) {
  if (pathname === '/') return path.join(rootDir, 'index.html');
  if (pathname.endsWith('/')) return path.join(rootDir, pathname, 'index.html');
  return path.join(rootDir, pathname);
}

function isInsideRoot(rootDir, targetPath) {
  const relative = path.relative(rootDir, targetPath);
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative);
}

export async function handlePreviewRequest({ rootDir = defaultDistDir, noindexHeader = false }, request, response) {
  const resolvedRoot = path.resolve(rootDir);
  const method = request.method ?? 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    response.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', 'Allow': 'GET, HEAD' });
    response.end('Method Not Allowed\n');
    return;
  }

  let pathname;
  let search;
  try {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    pathname = decodeURIComponent(url.pathname);
    search = url.search;
  } catch {
    response.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Bad Request\n');
    return;
  }

  const baseHeaders = noindexHeader ? { 'X-Robots-Tag': 'noindex, nofollow' } : {};

  const redirectTarget = canonicalRedirects.get(pathname);
  if (redirectTarget) {
    response.writeHead(301, { ...baseHeaders, Location: redirectTarget + search });
    response.end();
    return;
  }

  const candidatePath = resolveFilePath(resolvedRoot, pathname);
  if (isInsideRoot(resolvedRoot, candidatePath)) {
    try {
      const entry = await stat(candidatePath);
      if (entry.isFile()) {
        const extension = path.extname(candidatePath).toLowerCase();
        const contentType = MIME_TYPES[extension] ?? 'application/octet-stream';
        const body = await readFile(candidatePath);
        response.writeHead(200, {
          ...baseHeaders,
          'Content-Type': contentType,
          'Content-Length': String(body.byteLength),
        });
        response.end(method === 'HEAD' ? undefined : body);
        return;
      }
    } catch {
      // Fall through to strict 404 below; never fall back to index.html.
    }
  }

  try {
    const notFoundBody = await readFile(path.join(resolvedRoot, '404.html'));
    response.writeHead(404, {
      ...baseHeaders,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': String(notFoundBody.byteLength),
    });
    response.end(method === 'HEAD' ? undefined : notFoundBody);
  } catch {
    const fallback = Buffer.from('404 Not Found\n');
    response.writeHead(404, {
      ...baseHeaders,
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Length': String(fallback.byteLength),
    });
    response.end(method === 'HEAD' ? undefined : fallback);
  }
}

export function createPreviewServer({ rootDir = defaultDistDir, noindexHeader = false } = {}) {
  return createServer((request, response) => {
    void handlePreviewRequest({ rootDir, noindexHeader }, request, response);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const host = process.env.MARKETING_PREVIEW_HOST ?? '127.0.0.1';
  const port = Number(process.env.MARKETING_PREVIEW_PORT ?? 4173);
  const noindexHeader = process.env.MARKETING_INDEXABLE === 'false';
  const server = createPreviewServer({ rootDir: defaultDistDir, noindexHeader });
  server.listen(port, host, () => {
    console.log(`Aurelix marketing preview running at http://${host}:${port}/`);
  });
}
