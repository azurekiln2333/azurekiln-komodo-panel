/**
 * Repo-only translation keys.
 *
 * The tri-lingual dictionaries (`web/src/i18n/locales/*`) are owned by the
 * i18n slice, and `zh-CN` is their canonical schema: a key this folder needs
 * but the schema does not carry yet cannot be added from here (a missing
 * `zh-CN` entry makes every other dictionary fail `vue-tsc`). Instead each
 * extra key keeps its English source text in this map, and `useRepoText()`
 * resolves in this order:
 *
 *   the locale dictionary  ->  the shared resource TEXT map  ->  this map  ->  the key
 *
 * That keeps every string translated where a translation exists, readable
 * where one does not, and movese these keys into the dictionaries later with
 * no component change.
 */
import { useI18n } from "@/i18n";
import { makeResourceT, type ResourceT } from "../build/resource-kit";

/** Repo strings the shared dictionaries do not carry yet. */
export const REPO_TEXT = {
  // executions
  "resources.repo.executions.confirmClone":
    "Clone {name} on its Server now?",
  "resources.repo.executions.confirmReclone":
    "Reclone {name}? The existing clone on its Server is replaced.",
  "resources.repo.executions.confirmPull": "Pull the latest commits into {name}?",
  "resources.repo.executions.confirmBuild":
    "Build {name} with its attached Builder?",
  "resources.repo.executions.confirmCancel":
    "Cancel the build of {name} that is currently running?",
  "resources.repo.executions.batchPull": "Pull Many",
  "resources.repo.executions.batchClone": "Clone Many",
  "resources.repo.executions.batchBuild": "Build Many",
  "resources.repo.executions.selectRepos": "Select one or more Repos first.",
  "resources.repo.executions.confirmBatch":
    "{action} ({count} selected)?\n\nPattern sent to Komodo:\n{pattern}",

  // table
  "resources.repo.table.hash": "Latest Commit",

  // tabs
  "resources.repo.tabs.alerts": "Alerts",
  "resources.repo.tabs.updates": "Updates",
  "resources.repo.tabs.alertsDescription":
    "Recent alerts raised for this Repo.",

  // info
  "resources.repo.targets": "Targets",
  "resources.repo.openInGit": "Open in Git",

  // webhooks
  "resources.repo.webhook.description":
    "Register this URL with your {integration} repository so pushes trigger Komodo.",
  "resources.repo.webhook.urlHint":
    "Copy this URL into the provider's webhook settings.",
  "resources.repo.webhook.idOrNameHint":
    "Whether the URL addresses the Repo by its id or by its name.",
  "resources.repo.webhook.byId": "By Id",
  "resources.repo.webhook.byName": "By Name",
  "resources.repo.webhook.enabledHint":
    "Whether incoming webhooks actually trigger an action.",

  // new dialog
  "resources.repo.new.title": "New Repo",
  "resources.repo.new.subtitle":
    "Only the name and Git source are needed to start; everything else is editable in the Config tab.",
  "resources.repo.new.namePlaceholder": "Input repo name",
  "resources.repo.new.created": "Created Repo {name}",

  // delete / copy
  "resources.repo.delete.title": "Delete Repo",
  "resources.repo.delete.button": "Delete",
  "resources.repo.delete.deleted": "Repo deleted",
  "resources.repo.copy.title": "Copy Repo",
  "resources.repo.copy.button": "Copy",
  "resources.repo.copy.subtitle":
    "Creates a new Repo with the same configuration under a new name.",
  "resources.repo.copy.namePlaceholder": "New name for {name}",
  "resources.repo.copy.created": "Copied Repo as {name}",
} as const;

export type RepoTextKey = keyof typeof REPO_TEXT;

const REPO_TEXT_LOOKUP = REPO_TEXT as Record<string, string>;

function interpolate(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  let value = template;
  for (const [name, param] of Object.entries(params)) {
    value = value.replaceAll(`{${name}}`, String(param));
  }
  return value;
}

/** Wrap the shared resource `t` with this folder's English fallbacks. */
export function makeRepoText(resourceT: ResourceT): ResourceT {
  return (key: string, params?: Record<string, string | number>) => {
    const resolved = resourceT(key, params);
    if (resolved !== key) return resolved;
    const fallback = REPO_TEXT_LOOKUP[key];
    if (fallback === undefined) return key;
    return interpolate(fallback, params);
  };
}

/** The `t` used by every component in this folder. */
export function useRepoText(): ResourceT {
  const { t } = useI18n();
  return makeRepoText(makeResourceT(t));
}
