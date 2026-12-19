/**
 * Log line -> safe HTML.
 *
 * Komodo runs `ansi-to-html` output through `sanitize-html` before it reaches
 * `v-html`, because a container's stdout is attacker-influenced: a crafted
 * escape sequence can otherwise inject markup. The conversions live in a plain
 * `.ts` module (not a component) so they can be unit-tested without mounting a
 * Vue instance, and so `LogViewer` and `ScheduleErrorBadge` share one
 * implementation instead of two copies that drift.
 *
 * The sanitiser is a hand-written allow-list rather than a dependency: the only
 * markup this module ever produces is `<span style="color: #hex">` from our own
 * escape-sequence expansion, so the job is "drop everything that is not that".
 */

const ALLOWED_TAGS = new Set(["span", "br", "b", "i", "u", "strong", "em", "pre", "code"]);

/** The 16 ANSI foreground colours, tuned to stay legible on both themes. */
const ANSI_COLORS: Record<number, string> = {
  30: "#3d4352",
  31: "#b3363b",
  32: "#1f7a52",
  33: "#96650a",
  34: "#0052cc",
  35: "#8e44ad",
  36: "#0d7f83",
  37: "#61708a",
  90: "#758299",
  91: "#d9534f",
  92: "#2f9966",
  93: "#c08a20",
  94: "#2467d2",
  95: "#a25fc0",
  96: "#17979b",
  97: "#191c1e",
};

/** Escape the five HTML-significant characters. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Keep only allow-listed tags, and rebuild each one with at most a
 * whitelisted `color` / `background-color` declaration.
 */
export function sanitizeLogHtml(html: string): string {
  return html.replace(
    /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g,
    (_match, closing: string, rawTag: string, attrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return "";
      if (closing) return `</${tag}>`;
      if (tag === "br") return "<br>";

      const styleMatch = /\bstyle\s*=\s*"([^"]*)"/i.exec(attrs);
      if (!styleMatch) return `<${tag}>`;

      const style = styleMatch[1]
        .split(";")
        .map((declaration) => declaration.trim())
        .filter((declaration) =>
          /^(?:color|background-color)\s*:\s*#[0-9a-f]{3,8}$/i.test(declaration),
        )
        .join("; ");

      return style ? `<${tag} style="${style}">` : `<${tag}>`;
    },
  );
}

/** Expand ANSI SGR codes in one line into `<span style>` markup. */
function expandAnsi(line: string): string {
  // ESC is the subject of the match, hence the control-character class.
  return line.replace(/\u001b\[([0-9;]*)m/g, (_match, codes: string) => {
    if (!codes) return "</span>";

    const declarations: string[] = [];
    for (const part of codes.split(";")) {
      const code = Number.parseInt(part, 10);
      if (Number.isNaN(code) || code === 0) return "</span>";
      if (code === 1) declarations.push("font-weight: 700");
      else if (code === 3) declarations.push("font-style: italic");
      else if (code === 4) declarations.push("text-decoration: underline");
      else if (ANSI_COLORS[code]) declarations.push(`color: ${ANSI_COLORS[code]}`);
    }
    return declarations.length ? `<span style="${declarations.join("; ")}">` : "";
  });
}

/** Convert one log line to safe HTML. */
export function logLineToHtml(line: string | undefined): string {
  if (!line) return "";
  return sanitizeLogHtml(expandAnsi(escapeHtml(line)));
}

/** Convert a multi-line log or error to safe HTML with `<br>` separators. */
export function updateLogToHtml(log: string | undefined): string {
  if (!log) return "";
  return log
    .split("\n")
    .map((line) => logLineToHtml(line))
    .join("<br>");
}

/** Strip ANSI codes entirely, for text-only consumers (copy, title attr). */
export function stripAnsi(line: string): string {
  // eslint-disable-next-line no-control-regex
  return line.replace(/\u001b\[[0-9;]*m/g, "");
}
