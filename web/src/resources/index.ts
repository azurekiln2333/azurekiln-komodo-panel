/**
 * The single registry the generic resource engine (`ResourceTable`,
 * `ResourceHeader`, `ResourcePage`, `ResourcesPage`) reads from.
 *
 * Each resource module exports a `<Type>Components` object conforming to
 * `RequiredResourceComponents`; this file maps `UsableResource` -> that
 * object so `/servers`, `/servers/:id`, `/stacks/:id/service/:service` etc.
 * render with zero per-resource page code.
 *
 * Registration is static-import based: the modules live in this same bundle
 * (they are plain TS facades), so there is no async boundary and the first
 * paint does not pay for it twice. Wave 2 owns the individual modules; every
 * one of them is imported here exactly once.
 *
 * It also re-exports the shared target helpers from `@/lib/targets` so
 * callers can import the registry and the target types from one place.
 *
 * Normalization
 * -------------
 * The eleven resource folders landed independently across parallel waves, so
 * their bundles differ in detail (some ship `Icon` as a glyph string, some use
 * a standalone `Info.vue` component instead of the shared `{[key]: Component}`
 * map, some declare `useFull` on a `Ref`). `normalizeBundle` adapts each raw
 * bundle to the single shared contract at registration time, instead of
 * forcing eleven unrelated folders to agree on one internal shape. No runtime
 * behaviour is altered: glyph strings render as text, standalone `Info`
 * components become the `Default` info entry, and `Ref` values are unwrapped.
 */

import { defineComponent, h, unref, type Component } from "vue";
import type {
  RequiredResourceComponents,
  ResourceComponentMap,
  ResourceIconValue,
} from "@/resources/shared/types";
import {
  RESOURCE_TARGETS,
  SIDEBAR_RESOURCES,
  SETTINGS_RESOURCES,
  isResourceType,
  resourceTypeOfPath,
  resourceTypeParam,
  usableResourcePath,
  type UsableResource,
  type UsableResourceTarget,
} from "@/lib/targets";

import { AlerterComponents } from "@/resources/alerter";
import { ActionComponents } from "@/resources/action";
import { BuildComponents } from "@/resources/build";
import { BuilderComponents } from "@/resources/builder";
import { DeploymentComponents } from "@/resources/deployment";
import { ProcedureComponents } from "@/resources/procedure";
import { RepoComponents } from "@/resources/repo";
import { ResourceSyncComponents } from "@/resources/sync";
import { ServerComponents } from "@/resources/server";
import { StackComponents } from "@/resources/stack";
import { SwarmComponents } from "@/resources/swarm";

/** Render a text glyph (`"🔨"`, `"📜"`, …) as a component. */
function glyphComponent(glyph: string): Component {
  return defineComponent({
    name: "ResourceGlyphIcon",
    setup() {
      return () => h("span", { class: "resource-icon-glyph", "aria-hidden": "true" }, glyph);
    },
  });
}

/** Wrap a standalone `Info` component as the contract's `{[key]: Component}` map. */
function infoMap(component: Component): Record<string, Component> {
  return { Default: component };
}

/**
 * Adapt a raw per-type bundle to the shared contract shape.
 *
 * Every resource folder satisfies its own structural contract; this brings
 * the handful of shape differences onto `RequiredResourceComponents`.
 */
function normalizeBundle(raw: unknown): RequiredResourceComponents {
  const bundle = { ...(raw as Record<string, unknown>) };

  if (typeof bundle.Icon === "string") {
    bundle.Icon = glyphComponent(bundle.Icon);
  }

  if (bundle.Info && typeof bundle.Info === "function") {
    bundle.Info = infoMap(bundle.Info as Component);
  }

  if (typeof bundle.useFull === "function") {
    const original = bundle.useFull as (...args: unknown[]) => unknown;
    bundle.useFull = (...args: unknown[]) => unref(original(...args));
  }

  if (typeof bundle.useListItem === "function") {
    const original = bundle.useListItem as (...args: unknown[]) => unknown;
    bundle.useListItem = (...args: unknown[]) => unref(original(...args));
  }

  return bundle as unknown as RequiredResourceComponents;
}

/** Every resource type's component bundle, keyed by its `UsableResource`. */
export const RESOURCE_COMPONENTS: Record<UsableResource, RequiredResourceComponents> = {
  Server: normalizeBundle(ServerComponents),
  Swarm: normalizeBundle(SwarmComponents),
  Stack: normalizeBundle(StackComponents),
  Deployment: normalizeBundle(DeploymentComponents),
  Build: normalizeBundle(BuildComponents),
  Repo: normalizeBundle(RepoComponents),
  Procedure: normalizeBundle(ProcedureComponents),
  Action: normalizeBundle(ActionComponents),
  ResourceSync: normalizeBundle(ResourceSyncComponents),
  Builder: normalizeBundle(BuilderComponents),
  Alerter: normalizeBundle(AlerterComponents),
} as Record<UsableResource, RequiredResourceComponents>;

/**
 * Upstream-compatible name of the registry.
 *
 * `komodo-main/ui/src/resources` exposes the map as `ResourceComponents`; the
 * generic engine in `@/resources/shared/registry` reads it under that name.
 * Keeping both bindings on the same object means no caller has to guess which
 * spelling a given wave shipped.
 */
export const ResourceComponents: ResourceComponentMap = RESOURCE_COMPONENTS;

/**
 * Registration helper, kept for bundles that land after this file is
 * written (e.g. Deployment): replaces the entry for `type` in place.
 */
export function registerResource(type: UsableResource, bundle: unknown): void {
  RESOURCE_COMPONENTS[type] = normalizeBundle(bundle);
}

/**
 * The component bundle of a resource type, or `undefined` when the type
 * segment is not a resource (`/settings`, `/login`, a typo).
 */
export function resourceComponents(type: string | null | undefined): RequiredResourceComponents | undefined {
  if (!isResourceType(type)) return undefined;
  return RESOURCE_COMPONENTS[type];
}

/**
 * The icon component of a resource type (the `Icon` of its bundle).
 *
 * A folder may ship a glyph string instead of a component (Build / Repo /
 * Procedure / Action): the glyph is rendered as text by `ResourceIcon` via
 * `isIconGlyph`, so it must be allowed through the return type rather than
 * widened away.
 */
export function resourceIcon(type: string | null | undefined): ResourceIconValue | undefined {
  return resourceComponents(type)?.Icon;
}

/** Whether a type segment has a registered component bundle. */
export function hasResourceComponents(type: string | null | undefined): boolean {
  return resourceComponents(type) !== undefined;
}

export {
  RESOURCE_TARGETS,
  SIDEBAR_RESOURCES,
  SETTINGS_RESOURCES,
  isResourceType,
  resourceTypeOfPath,
  resourceTypeParam,
  usableResourcePath,
};
export type { UsableResource, UsableResourceTarget };
export type { ResourceComponentMap };

export default RESOURCE_COMPONENTS;
