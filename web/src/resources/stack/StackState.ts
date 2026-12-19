/**
 * Pure helpers behind the Stack row state badge.
 *
 * The badge renders a Stack's state as a human label with a visual tone:
 * the state's own name (`running`, `stopped`, ...) and, when the Stack has
 * pending image updates, the badge is flagged as such. `StacksTable` and the
 * `StackStateBadge` component both use it so a row and a header agree.
 *
 * No `@/` imports: `node --test` loads this module directly.
 */
import { stackTone, type StackStateName, type StackTone } from "./actions";

/** A Stack state as its lowercase display text (the Core enum value). */
export function stackStateText(state: StackStateName | undefined): string {
  return state ?? "unknown";
}

/**
 * Whether the Stack has an image update pending: any service reports one,
 * and (per the reference UI) every service being up to date means none.
 */
export function stackHasUpdate(
  services:
    | readonly {
        update_available?: boolean;
      }[]
    | undefined,
): boolean {
  if (!services || services.length === 0) return false;
  return services.some((service) => !!service.update_available);
}

/** The services of a Stack that report a newer image. */
export function stackServicesWithUpdate(
  services:
    | readonly {
        service: string;
        image?: string;
        latest_image?: string;
        update_available?: boolean;
      }[]
    | undefined,
): { service: string; image?: string; latest_image?: string }[] {
  if (!services) return [];
  return services
    .filter((service) => !!service.update_available)
    .map((service) => ({
      service: service.service,
      image: service.image,
      latest_image: service.latest_image,
    }));
}

export interface StackBadge {
  /** The state, as the badge text. */
  label: string;
  tone: StackTone;
  /** The Stack has a newer image for at least one service. */
  updateAvailable: boolean;
}

/**
 * The badge of a Stack: state text + tone, flagged when an update is
 * pending. A Stack that is down or unknown cannot be "updated".
 */
export function stackBadge(
  state: StackStateName | undefined,
  services?: readonly { update_available?: boolean }[],
): StackBadge {
  const updateAvailable =
    state !== undefined &&
    state !== "down" &&
    state !== "unknown" &&
    stackHasUpdate(services);
  return {
    label: stackStateText(state),
    tone: stackTone(state),
    updateAvailable,
  };
}

/**
 * The summary counts shown on the Stacks dashboard card, from
 * `GetStacksSummary`: running, stopped, unhealthy and unknown, plus down
 * (only shown while some exist), matching the reference UI.
 */
export function stackSummaryCards(
  summary:
    | {
        running?: number;
        stopped?: number;
        unhealthy?: number;
        unknown?: number;
        down?: number;
      }
    | undefined,
): { key: "down" | "running" | "stopped" | "unhealthy" | "unknown"; value: number }[] {
  const running = summary?.running ?? 0;
  const stopped = summary?.stopped ?? 0;
  const unhealthy = summary?.unhealthy ?? 0;
  const unknown = summary?.unknown ?? 0;
  const down = summary?.down ?? 0;
  const cards: { key: "down" | "running" | "stopped" | "unhealthy" | "unknown"; value: number }[] =
    [];
  if (running === 0 && stopped === 0 && unhealthy === 0 && unknown === 0) {
    cards.push({ key: "down", value: down });
  }
  cards.push(
    { key: "running", value: running },
    { key: "stopped", value: stopped },
    { key: "unhealthy", value: unhealthy },
    { key: "unknown", value: unknown },
  );
  return cards;
}

/** The dashboard summary card labels, ordered as `stackSummaryCards`. */
export const STACK_SUMMARY_LABELS: Record<
  "down" | "running" | "stopped" | "unhealthy" | "unknown",
  string
> = {
  down: "stacks.summary.down",
  running: "stacks.summary.running",
  stopped: "stacks.summary.stopped",
  unhealthy: "stacks.summary.unhealthy",
  unknown: "stacks.summary.unknown",
};
