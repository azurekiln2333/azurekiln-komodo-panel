<script setup lang="ts">
/**
 * The network mode picker of a Deployment (`--network`): lists the Swarm's
 * networks (`ListSwarmNetworks`) or the Server's (`ListNetworks`) plus a
 * `Custom` input for names not in the list.
 *
 * Mirrors `komodo-main/ui/src/resources/deployment/config/network.tsx`.
 */
import { computed, ref } from "vue";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    swarmId: string | undefined;
    serverId: string | undefined;
    selected: string | undefined;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{ select: [network: string] }>();

const { t } = useI18n();
const customMode = ref(false);

const swarmNetworks = useRead(
  "ListSwarmNetworks",
  () => ({ swarm: props.swarmId ?? "" }),
  { enabled: computed(() => !!props.swarmId) },
);
const serverNetworks = useRead(
  "ListNetworks",
  () => ({ server: props.serverId ?? "" }),
  { enabled: computed(() => !props.swarmId && !!props.serverId) },
);

const available = computed(() =>
  (props.swarmId ? swarmNetworks.data.value : serverNetworks.data.value)
    ?.map((network) => network.name)
    .filter((name): name is string => !!name) ?? [],
);

const networks = computed(() => {
  const list = available.value;
  const current = props.selected;
  if (!current || list.includes(current)) return [...list, "Custom"];
  return [...list, current, "Custom"];
});

function onChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if (value === "Custom") {
    customMode.value = true;
    emit("select", "");
    return;
  }
  if (value) emit("select", value);
}

function onCustomBlur() {
  customMode.value = false;
}

function onCustomKeydown(event: KeyboardEvent) {
  if (event.key === "Enter") customMode.value = false;
}
</script>

<template>
  <div class="network-selector">
    <input
      v-if="customMode"
      class="network-selector__input"
      :value="selected ?? ''"
      :disabled="disabled"
      :placeholder="t('deployment.config.customNetworkPlaceholder')"
      autofocus
      @input="emit('select', ($event.target as HTMLInputElement).value)"
      @blur="onCustomBlur"
      @keydown="onCustomKeydown"
    />
    <select
      v-else
      class="network-selector__select"
      :value="selected ?? ''"
      :disabled="disabled"
      @change="onChange"
    >
      <option v-if="!selected" value="" disabled>{{ t("common.select") }}</option>
      <option v-for="name in networks" :key="name" :value="name">
        {{ name === "Custom" ? t("deployment.config.customNetwork") : name }}
      </option>
    </select>
  </div>
</template>

<style scoped>
.network-selector {
  display: inline-flex;
  max-width: 100%;
}
.network-selector__select,
.network-selector__input {
  padding: 7px 10px;
  min-width: 200px;
  max-width: 100%;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-8, 8px);
}
</style>
