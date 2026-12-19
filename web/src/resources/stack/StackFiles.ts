/**
 * Small pure helpers for the Stack file viewers.
 *
 * No `@/` imports: `node --test` loads this module directly.
 */

/** Whether the Stack's files can be edited (they live outside the config). */
export function canEditStackFiles(
  config:
    | { files_on_host?: boolean; repo?: string; linked_repo?: string }
    | undefined,
  canWrite: boolean,
): boolean {
  if (!canWrite || !config) return false;
  return !!config.files_on_host || !!config.repo || !!config.linked_repo;
}

/**
 * The editor language of a path, by its extension. `undefined` for a file
 * without one, so the caller can pick the compose default (YAML).
 */
export function languageFromPath(
  path: string | undefined,
):
  | "yaml"
  | "json"
  | "toml"
  | "shell"
  | "typescript"
  | "dockerfile"
  | "key_value"
  | "plaintext"
  | undefined {
  if (!path) return undefined;
  const file = path.split("/").pop() ?? path;
  const lower = file.toLowerCase();
  if (lower === "dockerfile" || lower.startsWith("dockerfile.")) return "dockerfile";
  if (lower === ".env" || lower.startsWith(".env.")) return "key_value";
  const ext = lower.includes(".") ? lower.split(".").pop() : undefined;
  switch (ext) {
    case "yaml":
    case "yml":
      return "yaml";
    case "json":
      return "json";
    case "toml":
      return "toml";
    case "sh":
    case "bash":
      return "shell";
    case "ts":
    case "js":
    case "mjs":
      return "typescript";
    default:
      return "plaintext";
  }
}

/** A short display name for a file path (its last segment). */
export function fileNameOf(path: string): string {
  return path.split("/").filter(Boolean).pop() ?? path;
}
