<script setup lang="ts">
/**
 * One pending change, rendered as a TOML code block or a side-by-side
 * diff, as `resources/sync/pending.tsx` renders it.
 *
 * Execute mode shows `current -> proposed` (the file wins), Commit mode
 * shows `proposed -> current` (the UI wins), which is why the two
 * orientations exist rather than one diff with swapped sides.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { CodeEditor, DiffEditor, Pill } from "@/ui";
import { Types } from "@/api/komodo-client";

const props = defineProps<{
  diff: Types.DiffData;
  view: "Execute" | "Commit";
  /** `Create` / `Update` / `Delete`, already reversed for Commit. */
  typeLabel: string;
  /** The resource / Variable / User Group label. */
  kindLabel: string;
  /** `Create` on the target (for the link vs name distinction). */
  targetType?: string;
  targetId?: string;
  /** Diff type intention: Good / Info / Critical. */
  intention: string;
}>();

const { t } = useI18n();

const intentionClass = computed(() => `is-${props.intention.toLowerCase()}`);

const original = computed(() => {
  if (props.diff.type !== "Update") return "";
  // Execute: file -> UI. Commit: UI -> file.
  return props.view === "Execute" ? props.diff.data.current : props.diff.data.proposed;
});

const modified = computed(() => {
  if (props.diff.type !== "Update") return "";
  return props.view === "Execute" ? props.diff.data.proposed : props.diff.data.current;
});

const createContents = computed(() =>
  props.diff.type === "Create" ? props.diff.data.proposed : "",
);

const deleteContents = computed(() =>
  props.diff.type === "Delete" ? props.diff.data.current : "",
);
</script>

<template>
  <article class="sync-diff ak-card">
    <header class="sync-diff__head ak-row-between">
      <div class="sync-diff__titles ak-row">
        <span class="sync-diff__type" :class="intentionClass">{{ typeLabel }}</span>
        <Pill small>{{ kindLabel }}</Pill>
        <slot name="target" />
      </div>
      <div class="sync-diff__actions ak-row"><slot name="actions" /></div>
    </header>

    <!-- Create / Delete: one TOML block -->
    <CodeEditor
      v-if="diff.type === 'Create'"
      :model-value="createContents"
      language="toml"
      read-only
      :height="360"
    />
    <CodeEditor
      v-else-if="diff.type === 'Delete'"
      :model-value="deleteContents"
      language="toml"
      read-only
      :height="360"
    />

    <!-- Update: side-by-side diff -->
    <DiffEditor
      v-else
      :original="original"
      :modified="modified"
      language="toml"
      :height="420"
    />

    <p class="sync-diff__caption">
      <template v-if="view === 'Execute'">
        {{ t("Current file contents on the left, the UI's proposed contents on the right.") }}
      </template>
      <template v-else>
        {{ t("The UI's current contents on the left, the file's proposed contents on the right.") }}
      </template>
    </p>
  </article>
</template>


<style scoped>
.sync-diff {
  display: grid;
  gap: 10px;
  min-width: 0;
  padding: 14px 16px;
}

.sync-diff__head {
  align-items: center;
  gap: 8px 12px;
  min-width: 0;
}

.sync-diff__titles {
  gap: 8px;
  min-width: 0;
}

.sync-diff__type {
  font-size: var(--ak-fs-small);
  font-weight: 650;
}

.sync-diff__type.is-good {
  color: var(--ak-success);
}

.sync-diff__type.is-critical {
  color: var(--ak-danger);
}

.sync-diff__type.is-info {
  color: var(--ak-primary-text);
}

.sync-diff__actions {
  gap: 8px;
}

.sync-diff__caption {
  margin: 0;
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  line-height: 1.55;
}
</style>