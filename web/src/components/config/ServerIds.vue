<script setup lang="ts">
/**
 * An ordered list of Servers: a Server Builder's build servers, a Swarm's
 * manager nodes.
 *
 * Each row is a picker, each Server is picked at most once (the row's own id is
 * excluded from its option list so the picker cannot self-collide), and rows
 * are added empty. The tuple order matters — Core builds on the first
 * reachable server in list order — so reordering is not offered here.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import ConfigItem from "@/ui/ConfigItem.vue";
import SearchPicker from "@/ui/SearchPicker.vue";

const props = withDefaults(
  defineProps<{
    label: string;
    description: string;
    serverIds?: string[];
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  (e: "update:serverIds", value: string[]): void;
}>();

const { t } = useI18n();

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

const serversQuery = useRead("ListServers", { query: {} } as never, {
  enabled: true,
}) as unknown as { data?: unknown };

const ids = computed(() => props.serverIds ?? []);

interface ServerOption {
  value: string;
  label: string;
  sublabel?: string;
}

const allServers = computed<ServerOption[]>(() => {
  const rows = unwrap<Array<{ id?: string; name?: string }>>(serversQuery.data) ?? [];
  return rows
    .map((row) => ({
      value: row.id ?? "",
      label: row.name ?? row.id ?? "",
      sublabel: row.id && row.name ? row.id : undefined,
    }))
    .filter((option) => option.value);
});

/** Options for one row: every Server not already picked elsewhere. */
function optionsFor(index: number): ServerOption[] {
  const taken = new Set(ids.value.filter((_, i) => i !== index));
  return allServers.value.filter((option) => !taken.has(option.value));
}

function setAt(index: number, serverId: string) {
  emit(
    "update:serverIds",
    ids.value.map((id, i) => (i === index ? serverId : id)),
  );
}

function remove(index: number) {
  emit(
    "update:serverIds",
    ids.value.filter((_, i) => i !== index),
  );
}

function add() {
  emit("update:serverIds", [...ids.value, ""]);
}
</script>

<template>
  <ConfigItem :label="label" :description="description">
    <div class="server-ids">
      <div v-for="(serverId, index) in ids" :key="index" class="server-id-row">
        <SearchPicker
          :options="optionsFor(index)"
          :model-value="serverId"
          :placeholder="t('serverIds.select')"
          :empty-label="t('serverIds.none')"
          :disabled="disabled"
          @update:model-value="setAt(index, $event)"
        />

        <button
          v-if="!disabled"
          class="ak-icon-btn is-danger"
          type="button"
          :aria-label="t('serverIds.remove')"
          :title="t('serverIds.remove')"
          @click="remove(index)"
        >
          <svg
            class="ak-icon ak-icon-sm"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M5 12h14" />
          </svg>
        </button>
      </div>

      <button
        v-if="!disabled"
        class="ak-btn is-sm add-server"
        type="button"
        @click="add"
      >
        <svg
          class="ak-icon ak-icon-sm"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        {{ t("serverIds.add") }}
      </button>
    </div>
  </ConfigItem>
</template>

<style scoped>
.server-ids {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.server-id-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 400px;
}

.server-id-row :deep(.picker) {
  flex: 1 1 auto;
}

.add-server {
  justify-self: start;
}
</style>
