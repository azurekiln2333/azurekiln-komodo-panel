/**
 * Resource component contract for the 11 Komodo resource types.
 *
 * Ported from `komodo-main/ui/src/resources/index.tsx`. The concrete
 * per-type `ResourceComponents` map is wired in `@/resources` (Wave 3);
 * the shared engine reads it defensively so the generic pages stay
 * usable while the per-type folders land in parallel.
 *
 * Every member is optional: a resource folder may ship only the pieces
 * it has (a Builder has no executions, a Swarm no `New` modal), and the
 * engine renders its own fallback for whatever is missing.
 *
 * The contract is deliberately *structural* and only as strict as the
 * consumers need: each bundle is built by a different wave, with its own
 * local `bundle-types.ts`, so the members here accept the union of the
 * shapes those folders actually produce (`Icon` as a component *or* a
 * glyph string, `Info` / `Executions` as a component or a labelled map,
 * lookup hooks returning a value or a `ComputedRef`). The shared engine
 * normalizes both shapes at the registry boundary (`./registry`), so a
 * page never has to care which one a folder chose.
 */
import type { Component } from "vue";
import type { Types } from "@/api/komodo-client";
import type { UsableResource } from "@/lib/targets";

export type { UsableResource };

/**
 * A type depending on the resource type (its config, info, list item
 * info, query specifics or sort field), where the resource type is only
 * known at runtime: TypeScript can't pair these with a resource type
 * known at runtime.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- per-resource types can't be paired with a runtime resource type
export type ResourceTypeDependent = any;

/** The `List<Type>s` query of any resource type. */
export type AnyResourceQuery = Types.ResourceQuery<ResourceTypeDependent>;

/** A single component of the engine (`Table`, `Config`, `State`, …). */
export type ResourceComponent = Component;

/**
 * A labelled row of components: `Info` renders one row per entry, and
 * `Executions` one button per entry. A folder that ships a single
 * component instead of a map is accepted too, and reads as one entry
 * (see `componentSlotEntries`).
 */
export type ResourceComponentSlot =
  | ResourceComponent
  | Record<string, ResourceComponent>;

/** The glyph a folder may use instead of an icon component. */
export type ResourceIconGlyph = string;

export type ResourceIconValue = ResourceComponent | ResourceIconGlyph;

/** Components optionally supplied by each per-type resource folder. */
export interface RequiredResourceComponents<
  Config = ResourceTypeDependent,
  Info = ResourceTypeDependent,
  ListItemInfo = ResourceTypeDependent,
> {
  /** The bundle's config / info / list-item-info types (type only). */
  __config?: Config;
  __info?: Info;
  __listItemInfo?: ListItemInfo;

  /** List table body: `resources`, `onServerSort`, `sort`. */
  Table?: ResourceComponent;
  /** New resource modal / button. */
  New?: ResourceComponent;
  /** Copy an existing resource (`Copy<Type>`). */
  Copy?: ResourceComponent;
  /** Delete dialog of a resource page. */
  Delete?: ResourceComponent;
  /** Dropdown menu of batch executions for the selected rows. */
  BatchExecutions?: ResourceComponent;
  /** Icon for the resource (`id`, `size`, `noColor`), or a glyph string. */
  Icon?: ResourceComponent | string;
  /** State badge (`id`). */
  State?: ResourceComponent;
  /** Config body (`id`). */
  Config?: ResourceComponent;
  /** Header info rows (`id`): a labelled map, or one component. */
  Info?: ResourceComponentSlot;
  /** Execution buttons (`id`): a labelled map, or one component. */
  Executions?: ResourceComponentSlot;
  /** Header for individual resource pages (`id`). */
  ResourcePageHeader?: ResourceComponent;
  /** Header of a list row / detail page (`id`). */
  Header?: ResourceComponent;
  /** "Read the files again" of a Stack / Build with files on the host. */
  RefreshCache?: ResourceComponent;
  /** Latest run summary of an Action (`id`). */
  LastRun?: ResourceComponent;
  /** Version list of a Build / Repo (`id`). */
  Versions?: ResourceComponent;
  /** Stats body of a Server / Build (`id`). */
  Stats?: ResourceComponent;
  /** Resources a Repo / Stack hosts (`id`). */
  Resources?: ResourceComponent;
  /** One-line description of the resource type. */
  Description?: ResourceComponent | (() => string);

  /** The state of a list item, mapped to an intention (`Good`, …). */
  stateIntention?: (state: never) => unknown;

  /**
   * List item lookup for the resource (cached by the type folder). The
   * folder may unwrap its own cache already, or return the query: the
   * engine only reads `.name` / `.id` / `.tags` from what it gets back
   * through `@/lib/hooks`, never from this member.
   */
  useListItem?: (id: string | undefined, ...rest: never[]) => unknown;
  /** Full resource lookup. */
  useFull?: (id: string) => unknown;
  /** External links belonging to the resource. */
  useResourceLinks?: (resource: never) => string[] | undefined;
  /** Dashboard summary data. */
  useDashboardSummaryData?: () => unknown;
  /** The latest run of an Action (polled separately). */
  useLatestRun?: (id: string) => unknown;
  /** The whole list of the type (only Stack / Swarm supply one). */
  useList?: (...args: never[]) => unknown;
}

/** The `ResourceComponents` registry: one entry per resource type. */
export type ResourceComponentMap = Partial<
  Record<UsableResource, RequiredResourceComponents>
>;

/**
 * Whether a value is a Vue component rather than a map of components.
 *
 * A map (`{ Header: X, State: Y }`) has no `setup` / `render` / `__name` of
 * its own; an SFC or `defineComponent` object has at least one of them, and
 * a functional component is a plain function.
 */
function isComponent(value: unknown): value is ResourceComponent {
  if (typeof value === "function") return true;
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) return false;
  return (
    "setup" in value ||
    "render" in value ||
    "template" in value ||
    "__name" in value ||
    "__file" in value ||
    "__hmrId" in value
  );
}

/**
 * `Info` / `Executions` as a `label -> component` map, whichever shape the
 * folder used. A single component reads as one entry under `Default`, so
 * `Object.entries` over the result is always the list of components.
 */
export function componentSlotEntries(
  slot: ResourceComponentSlot | undefined,
): Array<[string, ResourceComponent]> {
  if (!slot) return [];
  if (isComponent(slot)) return [["Default", slot]];
  return Object.entries(slot);
}

/**
 * A glyph icon (`📁`, `🔨`) is rendered as text, not through `<component>`:
 * this is the check `ResourceIcon` makes on the registry's `Icon`.
 *
 * A folder may ship a glyph where the contract asks for a component (the
 * Build / Repo / Procedure / Action bundles do), so the icon is read as
 * `unknown` and narrowed here rather than widening the contract: a string
 * in `Icon` would make `resourceIcon()` in `@/resources` unassignable to
 * `Component | undefined` for every caller.
 */
export function isIconGlyph(icon: unknown): icon is ResourceIconGlyph {
  return typeof icon === "string";
}
