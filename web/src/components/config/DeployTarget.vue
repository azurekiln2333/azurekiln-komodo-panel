<script setup lang="ts">
/**
 * Deploy target picker for Stacks and Deployments: a Swarm or a Server.
 *
 * The two are mutually exclusive — a Stack runs on exactly one Swarm, a
 * Deployment on exactly one Server — so picking one clears the other. The
 * component only shows the picker that is still reachable: the Swarm picker is
 * hidden once a Server is picked, and vice versa.
 *
 * `swarmsExist` comes from the parent because an install with no Swarms must
 * not offer a Swarm picker the operator can never satisfy.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import ConfigItem from "@/ui/ConfigItem.vue";
import SearchPicker from "@/ui/SearchPicker.vue";

const props = withDefaults(
  defineProps<{
    /** Picked Swarm id (the draft's first, then the config's). */
    swarmId?: string;
    /** Picked Server id. */
    serverId?: string;
    /** Whether any Swarm exists; hides the Swarm picker when false. */
    swarmsExist?: boolean;
    disabled?: boolean;
  }>(),
  { swarmsExist: true, disabled: false },
);

const emit = defineEmits<{
  (e: "update:swarmId", value: string): void;
  (e: "update:serverId", value: string): void;
}>();

const { t } = useI18n();

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

const swarmsQuery = useRead("ListSwarms", { query: {} } as never, {
  enabled: props.swarmsExist,
}) as unknown as { data?: unknown };

const serversQuery = useRead("ListServers", { query: {} } as never, {
  enabled: true,
}) as unknown as { data?: unknown };

function toOptions(rows: unknown): Array<{ value: string; label: string; sublabel?: string }> {
  const list = unwrap<Array<{ id?: string; name?: string }>>(rows) ?? [];
  return list
    .map((row) => ({
      value: row.id ?? "",
      label: row.name ?? row.id ?? "",
      sublabel: row.id && row.name ? row.id : undefined,
    }))
    .filter((option) => option.value);
}

const swarmOptions = computed(() => toOptions(swarmsQuery.data));
const serverOptions = computed(() => toOptions(serversQuery.data));

const showSwarm = computed(() => props.swarmsExist && !props.serverId);
const showServer = computed(() => !(props.swarmsExist && props.swarmId));

function setSwarm(id: string) {
  emit("update:swarmId", id);
  // A Stack / Deployment runs on a Swarm or a Server, not both.
  if (id) emit("update:serverId", "");
}

function setServer(id: string) {
  emit("update:serverId", id);
  if (id) emit("update:swarmId", "");
}
</script>

<template>
  <div class="deploy-target">
    <ConfigItem
      v-if="showSwarm"
      :label="swarmId ? t('deployTarget.swarmPicked') : t('deployTarget.selectSwarm')"
      :description="t('deployTarget.swarmDescription')"
    >
      <SearchPicker
        :options="swarmOptions"
        :model-value="swarmId"
        :placeholder="t('deployTarget.selectSwarm')"
        :empty-label="t('deployTarget.noSwarms')"
        clearable
        :disabled="disabled"
        @update:model-value="setSwarm"
      />
    </ConfigItem>

    <ConfigItem
      v-if="showServer"
      :label="serverId ? t('deployTarget.serverPicked') : t('deployTarget.selectServer')"
      :description="t('deployTarget.serverDescription')"
    >
      <SearchPicker
        :options="serverOptions"
        :model-value="serverId"
        :placeholder="t('deployTarget.selectServer')"
        :empty-label="t('deployTarget.noServers')"
        clearable
        :disabled="disabled"
        @update:model-value="setServer"
      />
    </ConfigItem>
  </div>
</template>

<style scoped>
.deploy-target {
  display: grid;
  gap: 10px;
  min-width: 0;
}
</style>
