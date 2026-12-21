/**
 * Export the resources a sync includes to TOML, for pasting into its file
 * (`ExportAllResourcesToToml`). Ported from the "Export TOML" helper on
 * the sync page: a one-shot execute that returns `{ toml }`.
 */
<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { Button, CodeEditor, CopyButton, Modal, Pill } from "@/ui";

const props = withDefaults(
  defineProps<{ includeResources?: boolean; includeVariables?: boolean; includeUserGroups?: boolean; tags?: string[] }>(),
  { includeResources: true },
);

const { t } = useI18n();
const open = ref(false);

/** `ExportAllResourcesToToml` is a **read** (it returns `{ toml }`), so it
 *  is gated on the read options and refetched when the dialog opens. */
const exported = useRead(
  "ExportAllResourcesToToml",
  {
    include_resources: props.includeResources,
    include_variables: props.includeVariables ?? false,
    include_user_groups: props.includeUserGroups ?? false,
    tags: props.tags?.length ? props.tags : undefined,
  },
  { enabled: open },
);

const toml = computed(() => exported.data.value?.toml ?? "");
const empty = computed(() => !exported.isPending.value && toml.value.length === 0);
</script>

<template>
  <Button variant="default" @click="open = true">{{ t("Export to TOML") }}</Button>
  <Modal v-model:open="open" :title="t('Export Resources to TOML')" xwide>
    <p class="ak-muted">
      {{ t("The resources this sync includes, as TOML, ready to paste into its file.") }}
    </p>
    <p v-if="exported.isPending.value" class="ak-muted">{{ t("Exporting…") }}</p>
    <p v-else-if="empty" class="ak-muted"><Pill small>{{ t("Nothing to export") }}</Pill></p>
    <template v-else>
      <CopyButton :content="toml" />
      <CodeEditor :model-value="toml" language="toml" read-only :height="480" />
    </template>
  </Modal>
</template>

