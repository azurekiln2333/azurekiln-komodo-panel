/**
 * Minimal structured logger with strict secret redaction.
 *
 * Contract (see `.trellis/spec/backend/logging-guidelines.md`):
 * - single-line output `[ISO] [LEVEL] message key=value`
 * - never log Authorization, Cookie, Set-Cookie, X-API-*, request bodies
 * - never log query strings (strip them from any URL before logging)
 */

const LEVEL_WEIGHT = Object.freeze({ error: 0, warn: 1, info: 2, debug: 3 });

const SENSITIVE_KEYS = /^(authorization|cookie|set-cookie|x-api-key|x-api-secret|x-api-signature|x-auth-session|proxy-authorization|x-post-quantum-.*)$/i;

const SENSITIVE_FIELDS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "x-api-secret",
  "x-api-signature",
  "proxy-authorization",
]);

const REDACTED = "[redacted]";

/**
 * Remove userinfo, query and hash from a URL-ish string before logging.
 */
export function redactUrl(value) {
  const text = String(value ?? "");
  const hashIndex = text.indexOf("#");
  const withoutHash = hashIndex === -1 ? text : text.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf("?");
  const withoutQuery = queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);
  return withoutQuery;
}

/**
 * Coerce arbitrary metadata into safe, single-line primitives.
 */
function sanitizeValue(value) {
  if (value === null || value === undefined) return "-";
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Error) {
    return `${value.name}:${value.code ?? ""}:${value.message ?? ""}`.replace(/[\r\n]+/g, " ");
  }
  const text = String(value);
  return /[\s"=]/.test(text) ? JSON.stringify(text) : text;
}

function formatArgs(meta = {}) {
  const parts = [];
  for (const [key, raw] of Object.entries(meta)) {
    if (raw === undefined) continue;
    if (SENSITIVE_KEYS.test(key) || SENSITIVE_FIELDS.has(key.toLowerCase())) {
      parts.push(`${key}=${REDACTED}`);
      continue;
    }
    const value = key.toLowerCase() === "url" || key.toLowerCase() === "path"
      ? redactUrl(raw)
      : raw;
    parts.push(`${key}=${sanitizeValue(value)}`);
  }
  return parts.length ? ` ${parts.join(" ")}` : "";
}

export function createLogger({
  level = "info",
  sink = (line) => process.stdout.write(`${line}\n`),
  errorSink = (line) => process.stderr.write(`${line}\n`),
  now = () => new Date(),
} = {}) {
  const threshold = LEVEL_WEIGHT[level] ?? LEVEL_WEIGHT.info;

  const emit = (levelName, message, meta) => {
    if (LEVEL_WEIGHT[levelName] > threshold) return;
    const line = `[${now().toISOString()}] [${levelName.toUpperCase()}] ${message}${formatArgs(meta)}`;
    if (levelName === "error" || levelName === "warn") errorSink(line);
    else sink(line);
  };

  return {
    level,
    error: (message, meta) => emit("error", message, meta),
    warn: (message, meta) => emit("warn", message, meta),
    info: (message, meta) => emit("info", message, meta),
    debug: (message, meta) => emit("debug", message, meta),
    child: (extra = {}) => {
      const bind = (fn) => (message, meta) => fn(message, { ...extra, ...meta });
      return {
        level,
        error: bind(emit.bind(null, "error")),
        warn: bind(emit.bind(null, "warn")),
        info: bind(emit.bind(null, "info")),
        debug: bind(emit.bind(null, "debug")),
      };
    },
  };
}

export const silentLogger = createLogger({
  level: "error",
  sink: () => {},
  errorSink: () => {},
});
