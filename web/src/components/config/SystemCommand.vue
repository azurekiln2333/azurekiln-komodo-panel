<script setup lang="ts">
/**
 * Command editor for `Types.SystemCommand` (pre/post deploy hooks, init
 * scripts, Core onboarding commands).
 *
 * Two modes, and the mode changes what the text means:
 *  - **shell mode**: the whole text is handed to `sh -c`, so newlines and
 *    shell syntax all work as written;
 *  - **line mode**: every non-blank, non-comment line is one command, run in
 *    sequence with its own exit status.
 *
 * The hint under the editor states which one applies, because the difference is
 * invisible in the text itself and is the usual cause of a silently no-op hook.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import ConfigItem from "@/ui/ConfigItem.vue";
import CodeEditor from "@/ui/CodeEditor.vue";
import Switch from "@/ui/Switch.vue";

export interface SystemCommandValue {
  path?: string;
  command?: string;
  shell_mode?: boolean;
}

const props = withDefaults(
  defineProps<{
    value?: SystemCommandValue;
    disabled?: boolean;
    /** Hide the "Path" row for commands that always run at the root. */
    showPath?: boolean;
    height?: number;
  }>(),
  { disabled: false, showPath: true, height: 260 },
);

const emit = defineEmits<{
  (e: "update:value", value: SystemCommandValue): void;
}>();

const { t } = useI18n();

const command = computed(() => props.value?.command ?? "");

const shellMode = computed({
  get: () => props.value?.shell_mode ?? false,
  set: (value: boolean) => update({ shell_mode: value }),
});

const placeholder = computed(() =>
  shellMode.value
    ? t("systemCommand.shellPlaceholder")
    : t("systemCommand.linePlaceholder"),
);

const hint = computed(() =>
  shellMode.value ? t("systemCommand.shellHint") : t("systemCommand.lineHint"),
);

function update(patch: Partial<SystemCommandValue>) {
  emit("update:value", { ...(props.value ?? {}), ...patch });
}
</script>

<template>
  <div class="system-command">
    <ConfigItem
      v-if="showPath"
      :label="t('systemCommand.path')"
      :description="t('systemCommand.pathHint')"
    >
      <input
        class="ak-input ak-mono system-command-path"
        type="text"
        :value="value?.path ?? ''"
        :disabled="disabled"
        :placeholder="t('systemCommand.pathPlaceholder')"
        :aria-label="t('systemCommand.path')"
        autocomplete="off"
        spellcheck="false"
        @input="update({ path: ($event.target as HTMLInputElement).value })"
      />
    </ConfigItem>

    <ConfigItem
      :label="t('systemCommand.shellMode')"
      :description="t('systemCommand.shellModeHint')"
    >
      <Switch
        v-model="shellMode"
        :label="t('systemCommand.shellModeLabel')"
        :disabled="disabled"
      />
    </ConfigItem>

    <div class="system-command-editor">
      <CodeEditor
        :model-value="command"
        language="shell"
        :height="height"
        :read-only="disabled"
        :placeholder="placeholder"
        @update:model-value="update({ command: $event })"
      />
      <p class="ak-hint">{{ hint }}</p>
    </div>
  </div>
</template>

<style scoped>
.system-command {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.system-command-path {
  max-width: 320px;
}

.system-command-editor {
  display: grid;
  gap: 6px;
  min-width: 0;
}
</style>
