<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { listsEqual } from "./utils";

const ALL_PERMISSIONS_BY_TYPE: Record<string, Types.SpecificPermission[] | undefined> = {
  Swarm: [Types.SpecificPermission.Attach, Types.SpecificPermission.Inspect, Types.SpecificPermission.Logs],
  Server: [
    Types.SpecificPermission.Attach,
    Types.SpecificPermission.Inspect,
    Types.SpecificPermission.Logs,
    Types.SpecificPermission.Terminal,
    Types.SpecificPermission.Processes,
  ],
  Stack: [Types.SpecificPermission.Inspect, Types.SpecificPermission.Logs, Types.SpecificPermission.Terminal],
  Deployment: [Types.SpecificPermission.Inspect, Types.SpecificPermission.Logs, Types.SpecificPermission.Terminal],
  Build: [Types.SpecificPermission.Attach, Types.SpecificPermission.Inspect],
  Repo: [Types.SpecificPermission.Attach],
  Builder: [Types.SpecificPermission.Attach],
  ResourceSync: [Types.SpecificPermission.Inspect],
};

const props = defineProps<{
  type: string;
  specific: Types.SpecificPermission[];
  disabled?: boolean;
}>();
const emit = defineEmits<{ (e: "change", specific: Types.SpecificPermission[]): void }>();

const { t } = useI18n();

const options = computed<Types.SpecificPermission[]>(() => ALL_PERMISSIONS_BY_TYPE[props.type] ?? []);
const local = ref<Types.SpecificPermission[]>([...props.specific]);

const sourceKey = computed(() => `${props.type}:${props.specific.join(",")}`);
watch(sourceKey, () => {
  local.value = [...props.specific];
});

function labelFor(option: Types.SpecificPermission): string {
  return t(`permissions.specific${option}`);
}

function toggle(option: Types.SpecificPermission) {
  if (local.value.includes(option)) {
    local.value = local.value.filter((item) => item !== option);
  } else {
    local.value = [...local.value, option];
  }
}

function onBlur() {
  if (!listsEqual(props.specific, local.value)) {
    emit("change", local.value);
  }
}

function clear() {
  local.value = [];
  emit("change", []);
}
</script>

<template>
  <div class="specific-selector" @focusout="onBlur">
    <div class="specific-options">
      <label v-for="option in options" :key="option" class="specific-option">
        <input
          type="checkbox"
          :checked="local.includes(option)"
          :disabled="props.disabled || options.length === 0"
          @change="toggle(option)"
        />
        <span>{{ labelFor(option) }}</span>
      </label>
    </div>
    <button
      v-if="local.length"
      type="button"
      class="ak-btn is-sm is-ghost"
      :disabled="props.disabled"
      @click="clear"
    >
      {{ t("common.clear") }}
    </button>
  </div>
</template>

<style scoped>
.specific-selector { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.specific-options { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.specific-option { display: inline-flex; align-items: center; gap: 4px; font-size: 12.5px; color: var(--text-2); cursor: pointer; }
</style>
