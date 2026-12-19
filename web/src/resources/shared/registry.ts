/**
 * Access to the per-resource component registry.
 *
 * The concrete `ResourceComponents` map lives in `@/resources` (Wave 3),
 * which imports every per-type folder. Those folders are still landing in
 * parallel, so the registry is resolved by static import (it is a plain
 * module, no async boundary) and looked up defensively: a type whose
 * folder is missing simply has no entry, and the generic pages render
 * their built-in fallbacks.
 */
import { computed, type ComputedRef } from "vue";
import type { UsableResource } from "@/lib/targets";
import * as resources from "@/resources";
import type {
  RequiredResourceComponents,
  ResourceComponentMap,
} from "./types";

/** The registry map, as `@/resources` exposes it under either name. */
const REGISTRY: ResourceComponentMap =
  (resources as unknown as { ResourceComponents?: ResourceComponentMap })
    .ResourceComponents ??
  (resources as unknown as { RESOURCE_COMPONENTS?: ResourceComponentMap })
    .RESOURCE_COMPONENTS ??
  {};

/** The component set of a resource type, if registered. */
export function getResourceComponents(
  type: UsableResource,
): RequiredResourceComponents | undefined {
  return REGISTRY[type];
}

/** Reactive component set of a resource type. */
export function useResourceComponents(
  type: () => UsableResource | undefined,
): ComputedRef<RequiredResourceComponents | undefined> {
  return computed(() => {
    const resolved = type();
    return resolved ? REGISTRY[resolved] : undefined;
  });
}

/** Every registered type's component set (dashboard summary cards). */
export function allResourceComponents(): ResourceComponentMap {
  return REGISTRY;
}

/** Whether a type has a registered bundle (the list / detail pages gate on it). */
export function hasResourceComponents(type: string | null | undefined): boolean {
  return !!type && !!REGISTRY[type as UsableResource];
}

/**
 * Load the registry once (idempotent). The static import above means the
 * map is already present; the function is kept so callers written against
 * the earlier async contract still compile and work.
 */
export function ensureResourceComponents(): Promise<void> {
  return Promise.resolve();
}
