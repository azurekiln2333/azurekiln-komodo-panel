<script setup lang="ts">
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";

const props = defineProps<{
  level?: Types.PermissionLevel;
  disabled?: boolean;
}>();
const emit = defineEmits<{ (e: "change", level: Types.PermissionLevel): void }>();

const { t } = useI18n();

const levels = computed(() => [
  { value: Types.PermissionLevel.None, label: t("permissions.levelNone") },
  { value: Types.PermissionLevel.Read, label: t("permissions.levelRead") },
  { value: Types.PermissionLevel.Execute, label: t("permissions.levelExecute") },
  { value: Types.PermissionLevel.Write, label: t("permissions.levelWrite") },
]);

function onChange(event: Event) {
  emit("change", (event.target as HTMLSelectElement).value as Types.PermissionLevel);
}
</script>

<template>
  <select
    class="ak-select permission-level-select"
    :value="props.level ?? Types.PermissionLevel.None"
    :disabled="props.disabled"
    @change="onChange"
  >
    <option v-for="lv in levels" :key="lv.value" :value="lv.value">{{ lv.label }}</option>
  </select>
</template>

<style scoped>
.permission-level-select { max-width: 200px; }
</style>
