<script setup lang="ts">
/**
 * The Stack's additional config files (`config_files`): files kept beside the
 * compose file (in the repo or on the host) that Komodo tracks, so they can be
 * edited in the UI and diffed when deciding whether to redeploy.
 *
 * Each entry is a path, the services it belongs to (all when empty) and what a
 * change to it requires (`Redeploy`, `Restart` or `None`).
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { Button, FormField, IconButton, Pill } from "@/ui";

const props = withDefaults(
  defineProps<{
    /** The Stack's service names, to pick which a file belongs to. */
    services: string[];
    value: Types.StackFileDependency[] | undefined;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  (e: "update:value", value: Types.StackFileDependency[]): void;
}>();

const { t } = useI18n();

const values = computed(() => props.value ?? []);
const requiresOptions = [
  Types.StackFileRequires.Redeploy,
  Types.StackFileRequires.Restart,
  Types.StackFileRequires.None,
];

function update(next: Types.StackFileDependency[]) {
  emit("update:value", next);
}

function add() {
  update([
    ...values.value,
    { path: "", services: [], requires: Types.StackFileRequires.Restart },
  ]);
}

function remove(index: number) {
  update(values.value.filter((_, i) => i !== index));
}

function setPath(index: number, path: string) {
  update(values.value.map((file, i) => (i === index ? { ...file, path } : file)));
}

function toggleService(index: number, service: string) {
  update(
    values.value.map((file, i) => {
      if (i !== index) return file;
      const services = file.services ?? [];
      return {
        ...file,
        services: services.includes(service)
          ? services.filter((s) => s !== service)
          : [...services, service],
      };
    }),
  );
}

function setRequires(index: number, requires: Types.StackFileRequires) {
  update(values.value.map((file, i) => (i === index ? { ...file, requires } : file)));
}

function requiresLabel(requires: Types.StackFileRequires | undefined): string {
  switch (requires) {
    case Types.StackFileRequires.Redeploy:
      return t("stacks.config.requiresRedeploy");
    case Types.StackFileRequires.Restart:
      return t("stacks.config.requiresRestart");
    case Types.StackFileRequires.None:
      return t("stacks.config.requiresNone");
    default:
      return t("stacks.config.requiresRestart");
  }
}
</script>

<template>
  <div class="stack-config-files">
    <Button v-if="!disabled" size="sm" variant="default" @click="add">
      <template #icon-left>
        <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </template>
      {{ t("stacks.config.addFile") }}
    </Button>

    <div v-if="values.length" class="stack-config-files__list">
      <div v-for="(file, index) in values" :key="index" class="stack-config-files__row">
        <FormField :label="t('stacks.config.filePath')">
          <div class="stack-config-files__path">
            <input
              class="ak-input ak-mono"
              type="text"
              :value="file.path"
              :placeholder="t('stacks.config.filePathPlaceholder')"
              :disabled="disabled"
              :aria-label="t('stacks.config.filePath')"
              spellcheck="false"
              @input="setPath(index, ($event.target as HTMLInputElement).value)"
            />
            <IconButton
              v-if="!disabled"
              :label="t('stacks.config.removeConfigFile')"
              danger
              @click="remove(index)"
            >
              <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </IconButton>
          </div>
        </FormField>

        <FormField :label="t('stacks.config.fileServices')">
          <div class="stack-config-files__services">
            <button
              v-for="service in services"
              :key="service"
              type="button"
              class="ak-badge is-sm"
              :class="file.services?.includes(service) ? 'is-primary' : ''"
              :aria-pressed="!!file.services?.includes(service)"
              :disabled="disabled"
              @click="toggleService(index, service)"
            >
              {{ service }}
            </button>
            <span v-if="!services.length" class="ak-small ak-muted">
              {{ t("stacks.config.noServices") }}
            </span>
          </div>
        </FormField>

        <FormField :label="t('stacks.config.fileRequires')">
          <div class="stack-config-files__requires">
            <button
              v-for="option in requiresOptions"
              :key="option"
              type="button"
              class="ak-badge is-sm"
              :class="(file.requires ?? Types.StackFileRequires.Restart) === option ? 'is-primary' : ''"
              :aria-pressed="(file.requires ?? Types.StackFileRequires.Restart) === option"
              :disabled="disabled"
              @click="setRequires(index, option)"
            >
              {{ requiresLabel(option) }}
            </button>
          </div>
        </FormField>

        <Pill v-if="file.services?.length" small>
          {{ t("stacks.config.fileForServices", { services: file.services.join(", ") }) }}
        </Pill>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stack-config-files {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.stack-config-files__list {
  display: grid;
  gap: 12px;
}

.stack-config-files__row {
  display: grid;
  gap: 8px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel-2);
}

.stack-config-files__path {
  display: flex;
  align-items: center;
  gap: 6px;
}

.stack-config-files__path .ak-input {
  flex: 1 1 240px;
  min-width: 0;
}

.stack-config-files__services,
.stack-config-files__requires {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.stack-config-files__services .ak-badge,
.stack-config-files__requires .ak-badge {
  cursor: pointer;
  border: 1px solid var(--border);
  background: var(--panel);
  color: var(--text-2);
}

.stack-config-files__services .ak-badge.is-primary,
.stack-config-files__requires .ak-badge.is-primary {
  background: var(--accent-weak);
  border-color: var(--accent);
  color: var(--accent-text);
}
</style>
