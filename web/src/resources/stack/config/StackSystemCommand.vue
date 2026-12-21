<script setup lang="ts">
/**
 * A pre / post deploy command (`SystemCommand`): the working directory, whether
 * the command runs through `sh -c`, and the command itself.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import type { Types } from "@/api/komodo-client";
import { Switch } from "@/ui";
import StackCodeEditor from "./StackCodeEditor.vue";

const props = withDefaults(
  defineProps<{
    value?: Types.SystemCommand;
    disabled?: boolean;
  }>(),
  { value: undefined, disabled: false },
);

const emit = defineEmits<{ (e: "update:value", value: Types.SystemCommand): void }>();

const { t } = useI18n();

const command = computed(() => props.value?.command ?? "");
const shellMode = computed(() => props.value?.shell_mode ?? false);

const placeholder = computed(() =>
  shellMode.value
    ? "  # Add a command to run.\n  "
    : "  # Add multiple commands on new lines. Supports comments and escaped newlines.\n  ",
);

function patch(next: Partial<Types.SystemCommand>) {
  emit("update:value", { ...(props.value ?? {}), ...next } as Types.SystemCommand);
}
</script>

<template>
  <div class="stack-system-command">
    <label class="ak-field">
      <span class="ak-label">{{ t("stacks.config.commandPath") }}</span>
      <input
        class="ak-input ak-mono"
        type="text"
        :value="value?.path ?? ''"
        :placeholder="t('stacks.config.commandPathPlaceholder')"
        :disabled="disabled"
        @input="patch({ path: ($event.target as HTMLInputElement).value })"
      />
    </label>

    <Switch
      :model-value="shellMode"
      :label="t('stacks.config.shellMode')"
      :hint="t('stacks.config.shellModeHint')"
      :disabled="disabled"
      @update:model-value="patch({ shell_mode: $event })"
    />

    <StackCodeEditor
      :value="command || placeholder"
      language="shell"
      :read-only="disabled"
      height="160px"
      :aria-label="t('stacks.config.command')"
      @update:value="patch({ command: $event })"
    />
  </div>
</template>

<style scoped>
.stack-system-command {
  display: grid;
  gap: 8px;
  max-width: 760px;
  min-width: 0;
}

.stack-system-command .ak-field {
  display: grid;
  gap: 6px;
  max-width: 360px;
}

.stack-system-command .ak-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
}
</style>
