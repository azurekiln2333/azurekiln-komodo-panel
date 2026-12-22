/**
 * Builder instance type column: a single `Server` ResourceLink per
 * selected server for a Server builder, or the instance type (eg.
 * `c5.xlarge`) for Aws / Url builders.
 *
 * Ported from `resources/builder/instance-type.tsx`.
 */
<script setup lang="ts">
import { computed } from "vue";
import { Cpu } from "@/ui/ak-icons";
import { useI18n } from "@/i18n";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import { useBuilder } from "./index";

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const builder = computed(() => useBuilder(props.id));
const info = computed(() => builder.value?.info);

const serverIds = computed(() =>
  info.value?.builder_type === "Server"
    ? (info.value.instance_type ?? "")
        .split(",")
        .map((id: string) => id.trim())
        .filter(Boolean)
    : [],
);
</script>

<template>
  <span v-if="info?.builder_type === 'Server'" class="builder-instance-type">
    <ResourceLink v-for="serverId in serverIds" :key="serverId" type="Server" :id="serverId" />
    <span v-if="serverIds.length === 0" class="ak-muted">{{ t("No servers") }}</span>
  </span>
  <span v-else-if="info?.instance_type" class="builder-instance-type">
    <Cpu :size="14" aria-hidden="true" />
    {{ info.instance_type }}
  </span>
  <span v-else class="ak-muted">—</span>
</template>

<style scoped>
.builder-instance-type {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
</style>
