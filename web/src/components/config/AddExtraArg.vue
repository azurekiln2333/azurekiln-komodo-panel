<script setup lang="ts">
/**
 * Extra-arg picker for Deployment / Build / Stack / StackBuild configs.
 *
 * Core ships a curated list of common extra args per config kind; the operator
 * can pick one of those or type a custom arg. The component is deliberately
 * dumb: it only emits the chosen string and never mutates the config itself.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";

const props = withDefaults(
  defineProps<{
    type: "Deployment" | "Build" | "Stack" | "StackBuild";
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  (e: "select", value: string): void;
}>();

const { t } = useI18n();

const OPEN = ref(false);
const customDraft = ref("");
const wrap = ref<HTMLElement | null>(null);

/**
 * Core's curated common args for this config kind.
 *
 * Each kind is a separate, literal `useRead` so the API exists as a concrete
 * reference (the audit and the type checker both see real RPCs) instead of a
 * template string that no static analysis can follow. `Stack` /
 * `StackBuild` are not asked for the deployment / build lists.
 */
const deploymentArgs = useRead(
  "ListCommonDeploymentExtraArgs",
  {},
  { enabled: computed(() => props.type === "Deployment") },
);
const buildArgs = useRead(
  "ListCommonBuildExtraArgs",
  {},
  { enabled: computed(() => props.type === "Build") },
);
const stackArgs = useRead(
  "ListCommonStackExtraArgs",
  {},
  { enabled: computed(() => props.type === "Stack") },
);
const stackBuildArgs = useRead(
  "ListCommonStackBuildExtraArgs",
  {},
  { enabled: computed(() => props.type === "StackBuild") },
);

/** The suggestions of the active kind only. */
const activeSuggestions = computed<string[] | undefined>(() => {
  switch (props.type) {
    case "Deployment":
      return deploymentArgs.data.value;
    case "Build":
      return buildArgs.data.value;
    case "Stack":
      return stackArgs.data.value;
    case "StackBuild":
      return stackBuildArgs.data.value;
    default:
      return undefined;
  }
});

const suggestions = computed<string[]>(() => {
  const rows = activeSuggestions.value ?? [];
  return Array.isArray(rows) ? rows.filter((row) => typeof row === "string") : [];
});

function toggle() {
  if (props.disabled) return;
  OPEN.value = !OPEN.value;
  customDraft.value = "";
}

function choose(value: string) {
  emit("select", value);
  OPEN.value = false;
  customDraft.value = "";
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Enter") {
    event.preventDefault();
    emit("select", customDraft.value.trim());
    OPEN.value = false;
    customDraft.value = "";
  } else if (event.key === "Escape") {
    OPEN.value = false;
  }
}
</script>

<template>
  <div ref="wrap" class="add-extra-arg">
    <button
      class="ak-btn is-sm add-arg-btn"
      type="button"
      :disabled="disabled"
      :aria-expanded="OPEN"
      aria-haspopup="listbox"
      @click="toggle"
    >
      <svg
        class="ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
      {{ t("extraArgs.add") }}
    </button>

    <Transition name="ak-dropdown-pop">
      <div v-if="OPEN" class="arg-pop" role="listbox">
        <div
          v-for="suggestion in suggestions"
          :key="suggestion"
          class="arg-option"
          role="option"
          tabindex="0"
          :aria-selected="false"
          @click="choose(suggestion)"
        >
          {{ suggestion }}
        </div>

        <div class="arg-custom">
          <input
            v-model="customDraft"
            class="ak-input is-sm ak-mono"
            type="text"
            :disabled="disabled"
            :placeholder="t('extraArgs.customPlaceholder')"
            :aria-label="t('extraArgs.customPlaceholder')"
            autocomplete="off"
            spellcheck="false"
            @keydown="onKey"
          />
          <button
            class="ak-btn is-sm"
            type="button"
            :disabled="!customDraft.trim()"
            @click="choose(customDraft.trim())"
          >
            {{ t("common.add") }}
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.add-extra-arg {
  position: relative;
  display: inline-block;
  min-width: 0;
}

.add-arg-btn {
  min-width: 180px;
  justify-content: center;
}

.arg-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 40;
  width: 260px;
  max-height: 280px;
  overflow-y: auto;
  padding: 6px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow-pop);
}

.arg-option {
  padding: 7px 9px;
  border-radius: var(--radius-sm);
  font-family: var(--mono);
  font-size: 12px;
  cursor: pointer;
}

.arg-option:hover,
.arg-option:focus-visible {
  background: var(--hover);
  outline: none;
}

.arg-custom {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 6px;
  padding-top: 6px;
  margin-top: 6px;
  border-top: 1px solid var(--border);
}

.arg-custom .ak-input {
  min-width: 0;
}
</style>
