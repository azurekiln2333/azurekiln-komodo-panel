<script setup lang="ts">
/**
 * Secret / Variable reference button.
 *
 * Inserts `[[KEY]]` — the interpolation syntax Core resolves at run time — into
 * whatever text field the operator was editing. The component does not know
 * about the field: it copies the token to the clipboard (the same convention
 * as the Komodo console) and the user pastes it, which keeps the control
 * usable from every editor regardless of cursor position.
 *
 * "Show All" is offered for Variables and Secrets (not Run Values, which only
 * exist for the duration of a run) and is emitted as `showAll` so the page can
 * route to the settings tab.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { toast } from "@/lib/toast";

const props = withDefaults(
  defineProps<{
    keys: string[];
    /** What the keys are; also the button label. */
    type: "Variable" | "Secret" | "Run Value";
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  /** Emitted when the operator asks to see the full list of keys. */
  (e: "showAll"): void;
  /** Emitted with the chosen key (without the `[[ ]]` wrapper). */
  (e: "select", key: string): void;
}>();

const { t } = useI18n();

const open = ref(false);
const query = ref("");

const sorted = computed(() =>
  [...props.keys].sort((a, b) => (a > b ? 1 : a < b ? -1 : 0)),
);

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase();
  if (!needle) return sorted.value;
  return sorted.value.filter((key) => key.toLowerCase().includes(needle));
});

const label = computed(() => {
  if (props.type === "Variable") return t("secrets.variables");
  if (props.type === "Run Value") return t("secrets.runValues");
  return t("secrets.secrets");
});

function toggle() {
  if (props.disabled) return;
  open.value = !open.value;
  query.value = "";
}

/** Copy `[[KEY]]` to the clipboard; reports success/failure via toast. */
async function copyKey(key: string) {
  const token = `[[${key}]]`;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(token);
    } else {
      const area = document.createElement("textarea");
      area.value = token;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    void toast(t("secrets.copied", { key }), "success");
    emit("select", key);
    open.value = false;
  } catch {
    void toast(t("secrets.copyFailed"), "error");
  }
}
</script>

<template>
  <div class="secret-selector">
    <button
      class="ak-btn is-sm secret-btn"
      type="button"
      :disabled="disabled"
      :aria-expanded="open"
      aria-haspopup="listbox"
      @click="toggle"
    >
      <svg
        class="ak-icon ak-icon-sm"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M11 4a7 7 0 1 0 4.9 11.9A7 7 0 0 0 11 4Zm10 16-4.2-4.2" />
      </svg>
      {{ label }}
    </button>

    <Transition name="ak-dropdown-pop">
      <div v-if="open" class="secret-pop" role="listbox">
        <div class="secret-search">
          <input
            v-model="query"
            class="ak-input is-sm"
            type="text"
            :placeholder="t('common.search')"
            :aria-label="t('common.search')"
          />
        </div>

        <div class="secret-list ak-scroll">
          <button
            v-for="key in filtered"
            :key="key"
            class="secret-option ak-mono"
            type="button"
            role="option"
            @click="copyKey(key)"
          >
            {{ key }}
          </button>

          <p v-if="!filtered.length" class="ak-small ak-muted secret-empty">
            {{ t("common.noResults") }}
          </p>
        </div>

        <button
          v-if="type !== 'Run Value'"
          class="secret-show-all"
          type="button"
          @click="emit('showAll'); open = false"
        >
          {{ t("secrets.showAll") }}
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.secret-selector {
  position: relative;
  display: inline-block;
  min-width: 0;
  max-width: 100%;
}

.secret-btn {
  max-width: 100%;
}

.secret-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 40;
  width: 300px;
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow-pop);
}

.secret-search {
  padding: 8px;
  border-bottom: 1px solid var(--border);
}

.secret-list {
  display: grid;
  gap: 2px;
  max-height: 240px;
  overflow-y: auto;
  padding: 6px;
}

.secret-option {
  width: 100%;
  padding: 7px 9px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.secret-option:hover,
.secret-option:focus-visible {
  background: var(--hover);
  outline: none;
}

.secret-empty {
  padding: 12px 8px;
  text-align: center;
}

.secret-show-all {
  width: 100%;
  padding: 8px;
  border: 0;
  border-top: 1px solid var(--border);
  background: var(--panel-2);
  color: var(--accent-text);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.secret-show-all:hover {
  background: var(--hover);
}
</style>
