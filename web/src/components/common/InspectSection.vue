<script setup lang="ts">
/**
 * "Inspect" panel: the raw JSON behind any Komodo read response.
 *
 * Available on every resource page as a debugging affordance (a support
 * engineer's window into exactly what Core returned). Reads on its own
 * `refetchInterval` only while the section is expanded, and `json` lets a page
 * hand in an already-fetched payload instead of double-querying.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import CodeEditor from "@/ui/CodeEditor.vue";
import SectionCard from "@/ui/SectionCard.vue";

const props = withDefaults(
  defineProps<{
    /** Read RPC to call, e.g. "GetServer". */
    read?: string;
    readParams?: Record<string, unknown>;
    /** Pre-fetched payload; suppresses the internal query. */
    json?: unknown;
    /** Start collapsed. */
    collapsed?: boolean;
    title?: string;
  }>(),
  { collapsed: false },
);

const { t } = useI18n();

const open = ref(!props.collapsed);

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

const query = useRead(
  (props.read ?? "GetCoreInfo") as never,
  (props.readParams ?? {}) as never,
  { enabled: !!props.read && props.json === undefined && open.value },
) as unknown as { data?: unknown; isPending?: unknown; isError?: unknown };

const payload = computed(() =>
  props.json !== undefined ? props.json : unwrap<unknown>(query.data),
);

const pending = computed(
  () => props.json === undefined && unwrap<boolean>(query.isPending) === true,
);

const failed = computed(
  () => props.json === undefined && unwrap<boolean>(query.isError) === true,
);
</script>

<template>
  <SectionCard :title="title ?? t('inspect.title')">
    <template #actions>
      <button class="ak-btn is-sm is-ghost" type="button" :aria-expanded="open" @click="open = !open">
        {{ open ? t("common.hide") : t("common.show") }}
      </button>
    </template>

    <div v-if="open" class="inspect-body">
      <p v-if="pending" class="ak-small ak-muted">{{ t("common.loading") }}</p>
      <p v-else-if="failed" class="ak-small ak-muted">{{ t("inspect.error") }}</p>
      <p v-else-if="payload === undefined" class="ak-small ak-muted">{{ t("inspect.noData") }}</p>
      <CodeEditor
        v-else
        :model-value="JSON.stringify(payload, null, 2)"
        language="json"
        read-only
        :height="320"
      />
    </div>
  </SectionCard>
</template>

<style scoped>
.inspect-body {
  min-width: 0;
}
</style>
