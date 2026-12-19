<script setup lang="ts">
/**
 * The secret / variable reference row under a config editor.
 *
 * Shows one `SecretSelector` per kind that actually has keys, and nothing at
 * all when the install has neither — an empty toolbar is noise. Secret reads
 * are scoped to the resource being edited (`server` or `builder`) so only the
 * secrets Core will accept for it are offered.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import SecretSelector from "./SecretSelector.vue";

const props = withDefaults(
  defineProps<{
    /** Server id or name — scopes the secret list. */
    server?: string;
    /** Builder id or name — scopes the secret list. */
    builder?: string;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  (e: "showAll", type: "Variable" | "Secret"): void;
  (e: "insert", value: string): void;
}>();

const { t } = useI18n();

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

const variablesQuery = useRead("ListVariables", {} as never, {
  enabled: true,
}) as unknown as { data?: unknown };

const secretParams = computed(() => {
  if (props.server) return { target: { type: "Server", id: props.server } };
  if (props.builder) return { target: { type: "Builder", id: props.builder } };
  return {};
});

const secretsQuery = useRead(
  "ListSecrets" as never,
  secretParams.value as never,
  { enabled: true },
) as unknown as { data?: unknown };

const variableKeys = computed<string[]>(() => {
  const rows = unwrap<Array<{ name?: string }>>(variablesQuery.data) ?? [];
  return Array.isArray(rows)
    ? rows.map((row) => row.name).filter((name): name is string => !!name)
    : [];
});

const secretKeys = computed<string[]>(() => {
  const rows = unwrap<string[]>(secretsQuery.data) ?? [];
  return Array.isArray(rows) ? rows.filter((row) => typeof row === "string") : [];
});

const hasAny = computed(() => variableKeys.value.length > 0 || secretKeys.value.length > 0);
</script>

<template>
  <div v-if="hasAny" class="secrets-search">
    <span class="secrets-label">{{ t("secrets.insert") }}</span>

    <SecretSelector
      v-if="variableKeys.length"
      type="Variable"
      :keys="variableKeys"
      :disabled="disabled"
      @select="emit('insert', `[[${$event}]]`)"
      @show-all="emit('showAll', 'Variable')"
    />

    <SecretSelector
      v-if="secretKeys.length"
      type="Secret"
      :keys="secretKeys"
      :disabled="disabled"
      @select="emit('insert', `[[${$event}]]`)"
      @show-all="emit('showAll', 'Secret')"
    />
  </div>
</template>

<style scoped>
.secrets-search {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.secrets-label {
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}
</style>
