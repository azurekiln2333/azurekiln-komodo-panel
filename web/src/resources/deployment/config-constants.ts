/**
 * Constants shared across the Deployment config sub-components.
 */

/** Core's `replicas` is an i32. */
export const MAX_REPLICAS = 2_147_483_647;

/** Core's `termination_timeout` is an i32 (seconds). */
export const MAX_TIMEOUT_SECONDS = 2_147_483_647;

/** Placeholder `term_signal_labels` for the key/value editor. */
export const DEFAULT_TERM_SIGNAL_LABELS = `  # SIGTERM: sigterm label
  # SIGQUIT: sigquit label
  # SIGINT: sigint label
  # SIGHUP: sighup label
`;

/** The value of a config field from the draft over the committed config. */
export function fieldValue<T, K extends keyof T>(update: Partial<T>, config: T | undefined, key: K): T[K] | undefined {
  const draft = update[key];
  return draft !== undefined ? draft : config?.[key];
}
