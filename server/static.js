/**
 * Hardened static file server for `web/dist`.
 *
 * Guarantees:
 * - every resolved path stays inside `STATIC_DIR` (traversal => 403)
 * - dotfiles are never served (`.env`, `.git/*` => 403)
 * - NUL bytes and malformed percent-encoding => 400/403
 * - `/assets/*` is immutable, `index.html` is `no-cache`
 * - unknown GET/HEAD paths fall back to the SPA shell
 * - missing `index.html` => 503 with an actionable message
 */

import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";

const MIME_TYPES = Object.freeze({
  ".html": "text/html; charset=utf-8",
  ".htm": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".cjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
});

const IMMUTABLE_CACHE = "public, max-age=31536000, immutable";
const REVALIDATE_CACHE = "no-cache";

export const INDEX_FILE = "index.html";

export function contentTypeFor(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  return MIME_TYPES[extension] ?? "application/octet-stream";
}

export class StaticError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = "StaticError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Map a request pathname onto an absolute path inside `staticDir`.
 * Throws `StaticError` for anything suspicious.
 */
export function resolveStaticPath(staticDir, pathname) {
  const raw = String(pathname ?? "/");
  if (raw.includes("\0")) {
    throw new StaticError(403, "PATH_REJECTED", "Forbidden");
  }

  let decoded;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw new StaticError(403, "PATH_REJECTED", "Forbidden");
  }
  if (decoded.includes("\0")) {
    throw new StaticError(403, "PATH_REJECTED", "Forbidden");
  }

  const segments = decoded.split(/[/\\]+/).filter(Boolean);
  for (const segment of segments) {
    // Reject dotfiles (`.env`, `.git`) and anything that looks like a
    // traversal attempt. Note `new URL()` normalizes `/assets/../../x` to
    // `/x` before it reaches us, so `..` can only appear in the raw string;
    // the resolved-path containment check below is the hard guarantee.
    if (segment === ".." || segment.startsWith(".")) {
      throw new StaticError(403, "PATH_REJECTED", "Forbidden");
    }
  }

  const root = path.resolve(staticDir);
  const candidate = path.resolve(root, ...segments);

  // Defence in depth: the resolved path must stay inside the root.
  const relative = path.relative(root, candidate);
  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new StaticError(403, "PATH_REJECTED", "Forbidden");
  }

  return { absolute: candidate, segments };
}

function cacheControlFor(segments, absolute) {
  if (segments.length && segments[0] === "assets") return IMMUTABLE_CACHE;
  if (path.basename(absolute) === INDEX_FILE) return REVALIDATE_CACHE;
  // Vite emits hashed filenames in /assets; everything else revalidates.
  return REVALIDATE_CACHE;
}

async function statFile(absolute) {
  try {
    const stats = await fsp.stat(absolute);
    return stats.isFile() ? stats : null;
  } catch {
    return null;
  }
}

async function readFile(absolute) {
  try {
    return await fsp.readFile(absolute);
  } catch {
    return null;
  }
}

function sendError(res, status, code, message, extraHeaders = {}) {
  const body = Buffer.from(JSON.stringify({ error: message, code }));
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": String(body.length),
    "cache-control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
}

function sendBuffer(req, res, status, buffer, headers) {
  res.writeHead(status, {
    "content-length": String(buffer.length),
    ...headers,
  });
  if (req.method === "HEAD") res.end();
  else res.end(buffer);
}

/**
 * Serve a static asset or fall back to the SPA shell.
 */
export async function serveStatic(req, res, config, logger, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    sendError(res, 405, "METHOD_NOT_ALLOWED", "Method Not Allowed", { allow: "GET, HEAD" });
    return;
  }

  let resolved;
  try {
    resolved = resolveStaticPath(config.staticDir, pathname);
  } catch (error) {
    if (error instanceof StaticError) {
      logger?.debug("static path rejected", { status: error.status });
      sendError(res, error.status, error.code, error.message);
      return;
    }
    throw error;
  }

  const { absolute, segments } = resolved;
  const indexAbsolute = path.join(path.resolve(config.staticDir), INDEX_FILE);

  // Directory-style requests (`/` or `/foo/`) resolve to the SPA shell.
  const isDirectoryish = segments.length === 0 || pathname.endsWith("/");

  if (!isDirectoryish) {
    const stats = await statFile(absolute);
    if (stats) {
      const buffer = await readFile(absolute);
      if (buffer) {
        sendBuffer(req, res, 200, buffer, {
          "content-type": contentTypeFor(absolute),
          "cache-control": cacheControlFor(segments, absolute),
          "last-modified": stats.mtime.toUTCString(),
        });
        return;
      }
    }
  }

  // SPA history fallback.
  const shell = await readFile(indexAbsolute);
  if (!shell) {
    logger?.error("SPA shell missing", { staticDir: config.staticDir });
    sendError(
      res,
      503,
      "SPA_SHELL_MISSING",
      `web/dist/${INDEX_FILE} not found in ${config.staticDir}. Run "npm run build" before starting the panel.`,
    );
    return;
  }

  sendBuffer(req, res, 200, shell, {
    "content-type": MIME_TYPES[".html"],
    "cache-control": REVALIDATE_CACHE,
  });
}

/** Synchronous existence check used for the startup log line. */
export function staticDirState(staticDir) {
  const indexAbsolute = path.join(path.resolve(staticDir), INDEX_FILE);
  try {
    return {
      exists: fs.statSync(staticDir).isDirectory(),
      indexExists: fs.statSync(indexAbsolute).isFile(),
    };
  } catch {
    return { exists: false, indexExists: false };
  }
}
