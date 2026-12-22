<script setup lang="ts">
/**
 * "Export to TOML" dialog.
 *
 * Two modes, same dialog: export an explicit `targets` list (or a list query's
 * whole result when `listQuery` is given), or — with no targets at all —
 * export the entire Core state (resources + variables + user groups).
 *
 * The payload is fetched only when the dialog opens, so a list page does not
 * pay for a full state export on every render.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import CodeEditor from "@/ui/CodeEditor.vue";
import CopyButton from "@/ui/CopyButton.vue";
import Modal from "@/ui/Modal.vue";

interface ResourceTarget {
  type: string;
  id: string;
}

const props = withDefaults(
  defineProps<{
    /** Controlled open state; omit it to let the built-in trigger manage it. */
    open?: boolean;
    /** Explicit resources to export. */
    targets?: ResourceTarget[];
    /** Or: export everything matching this list query. */
    listQuery?: { type: string; query: Record<string, unknown> };
    userGroups?: string[];
    tags?: string[];
    includeVariables?: boolean;
  }>(),
  {},
);

const emit = defineEmits<{ (e: "update:open", value: boolean): void }>();

/**
 * Uncontrolled mode: when no `open` prop is bound, the component owns the
 * state and renders its `trigger` slot as the opener button.
 */
const ownOpen = ref(false);
const isOpen = computed(() => props.open ?? ownOpen.value);

function setOpen(next: boolean) {
  ownOpen.value = next;
  emit("update:open", next);
}

const { t } = useI18n();

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

/** No target, list query, group or variable list: export all of Core. */
const exportAll = computed(
  () =>
    !props.targets &&
    !props.listQuery &&
    !props.userGroups &&
    !props.includeVariables,
);

const listTargetsQuery = useRead(
  `List${props.listQuery?.type ?? "Server"}s` as never,
  { query: props.listQuery?.query ?? {}, limit: 0 } as never,
  { enabled: isOpen.value && !!props.listQuery },
) as unknown as { data?: unknown };

const listTargets = computed<ResourceTarget[]>(() => {
  const rows = unwrap<Array<{ id?: string; name?: string }>>(listTargetsQuery.data) ?? [];
  return rows
    .map((row) => row.id ?? row.name)
    .filter((id): id is string => !!id)
    .map((id) => ({ type: props.listQuery!.type, id }));
});

const resolvedTargets = computed(() =>
  props.listQuery ? listTargets.value : props.targets ?? [],
);

const scopedExport = useRead(
  "ExportResourcesToToml" as never,
  {
    targets: resolvedTargets.value,
    user_groups: props.userGroups ?? [],
    include_variables: props.includeVariables,
  } as never,
  {
    enabled:
      isOpen.value &&
      !exportAll.value &&
      (!props.listQuery || listTargets.value.length > 0),
  },
) as unknown as { data?: unknown; isPending?: unknown };

const allExport = useRead(
  "ExportAllResourcesToToml" as never,
  {
    tags: props.tags,
    include_resources: true,
    include_variables: true,
    include_user_groups: true,
  } as never,
  { enabled: isOpen.value && exportAll.value },
) as unknown as { data?: unknown; isPending?: unknown };

const activeQuery = computed(() => (exportAll.value ? allExport : scopedExport));

const toml = computed(
  () => unwrap<{ toml?: string }>(activeQuery.value.data)?.toml ?? "",
);

const loading = computed(() => unwrap<boolean>(activeQuery.value.isPending) === true);
</script>

<template>
  <button
    v-if="props.open === undefined"
    class="ak-btn"
    type="button"
    @click="setOpen(true)"
  >
    <slot name="trigger">{{ t("exportToml.title") }}</slot>
  </button>

  <Modal
    :open="isOpen"
    :title="t('exportToml.title')"
    wide
    @update:open="setOpen($event)"
  >
    <div class="export-toml-body">
      <CodeEditor
        :model-value="toml"
        language="plaintext"
        read-only
        :height="460"
      >
        <template #overlay>
          <CopyButton :content="toml" />
        </template>
      </CodeEditor>
      <p v-if="loading" class="ak-small ak-muted">{{ t("common.loading") }}</p>
    </div>
  </Modal>
</template>

<style scoped>
.export-toml-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  min-width: 0;
}
</style>
