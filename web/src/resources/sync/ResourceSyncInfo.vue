<script setup lang="ts">
/**
 * Resource Sync Info tab: the files Core last read, with their read
 * errors. Ported from `resources/sync/info.tsx` + `resources/remote-file.tsx`.
 *
 * A file can be edited (Write on the Sync, and the sync sources its
 * files from a git repo or the host) and written back with
 * `WriteSyncFileContents`. The edit is a local draft keyed by
 * `resource_path/path`, so a list reorder never moves an editor's state
 * to another file, and a file emptied in the editor is the draft `""`
 * (Save writes it, Reset drops it).
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, CodeEditor, CopyButton, Pill, SectionCard } from "@/ui";
import { useFullResourceSync } from "./index";
import { Types } from "@/api/komodo-client";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const sync = useFullResourceSync(props.id);
const permissions = usePermissions({ type: "ResourceSync", id: props.id });
const canWrite = computed(() => permissions.value.canWrite);

/** Per-file drafts, keyed by `resource_path + "/" + path`. */
const drafts = ref<Record<string, string>>({});
/** Which files are expanded; files collapse only when there are > 2. */
const shown = ref<Record<string, boolean>>({});

const { mutateAsync: writeContents, isPending } = useWrite("WriteSyncFileContents", {
  onSuccess: (res: Types.Update) => {
    toast(
      res?.success ? t("Contents written.") : t("Failed to write contents."),
      res?.success ? "success" : "error",
    );
  },
});

const filesOnHost = computed(() => sync.value?.config?.files_on_host ?? false);
const gitRepo = computed(() => !!(sync.value?.config?.repo || sync.value?.config?.linked_repo));
const canEdit = computed(() => canWrite.value && (filesOnHost.value || gitRepo.value));

const remoteContents = computed(() => sync.value?.info?.remote_contents ?? []);
const remoteErrors = computed(() => sync.value?.info?.remote_errors ?? []);

/** Contents default hidden when there are more than two editors to show. */
const defaultShow = computed(() => remoteContents.value.length < 3);

function keyOf(file: { resource_path?: string; path: string }) {
  return `${file.resource_path ?? ""}/${file.path}`;
}

function isShown(key: string) {
  return shown.value[key] ?? defaultShow.value;
}

function toggleShown(key: string) {
  shown.value = { ...shown.value, [key]: !isShown(key) };
}

function draftOf(key: string) {
  return drafts.value[key];
}

function setDraft(key: string, contents: string | undefined) {
  if (contents === undefined) {
    const { [key]: _dropped, ...rest } = drafts.value;
    drafts.value = rest;
  } else {
    drafts.value = { ...drafts.value, [key]: contents };
  }
}

async function saveFile(file: Types.SyncFileContents, key: string) {
  const draft = drafts.value[key];
  if (draft === undefined || !sync.value) return;
  const res = await writeContents({
    sync: sync.value.name,
    resource_path: file.resource_path ?? "",
    file_path: file.path,
    contents: draft,
  });
  // A failed write keeps the draft so it can be retried.
  if ((res as unknown as Types.Update)?.success) setDraft(key, undefined);
}

async function initializeFile(file: Types.SyncFileContents) {
  if (!sync.value) return;
  await writeContents({
    sync: sync.value.name,
    resource_path: file.resource_path ?? "",
    file_path: file.path,
    contents: "## Add resources to get started\n",
  });
}
</script>

<template>
  <div class="sync-info ak-stack">
    <!-- Read errors: a missing / unparsable file, with Initialize File -->
    <SectionCard
      v-for="error in remoteErrors"
      :key="`err-${keyOf(error)}`"
      :title="error.path"
    >
      <p v-if="error.resource_path" class="ak-muted">
        {{ t("Folder: {path}", { path: error.resource_path }) }}
      </p>
      <template #actions>
        <Button v-if="canEdit" variant="default" size="sm" :loading="isPending" @click="initializeFile(error)">
          {{ t("Initialize File") }}
        </Button>
      </template>
      <pre class="sync-info__error ak-code-block">{{ error.contents }}</pre>
    </SectionCard>

    <!-- The files as Core last read them -->
    <SectionCard
      v-for="file in remoteContents"
      :key="`file-${keyOf(file)}`"
      :title="file.path"
    >
      <p v-if="file.resource_path" class="ak-muted">
        {{ t("Folder: {path}", { path: file.resource_path }) }}
      </p>
      <template #actions>
        <template v-if="canEdit">
          <Button
            variant="default"
            size="sm"
            :disabled="draftOf(keyOf(file)) === undefined"
            @click="setDraft(keyOf(file), undefined)"
          >
            {{ t("Reset") }}
          </Button>
          <Button
            size="sm"
            :loading="isPending"
            :disabled="draftOf(keyOf(file)) === undefined"
            @click="saveFile(file, keyOf(file))"
          >
            {{ t("Save") }}
          </Button>
        </template>
        <button
          type="button"
          class="ak-btn is-ghost is-sm"
          :aria-expanded="isShown(keyOf(file))"
          :aria-label="isShown(keyOf(file)) ? t('Collapse') : t('Expand')"
          @click="toggleShown(keyOf(file))"
        >
          {{ isShown(keyOf(file)) ? "−" : "+" }}
        </button>
        <CopyButton :content="file.contents" />
      </template>

      <p v-if="draftOf(keyOf(file)) !== undefined" class="sync-info__dirty ak-row">
        <Pill tone="warn" small>{{ t("Unsaved changes") }}</Pill>
      </p>

      <CodeEditor
        v-if="isShown(keyOf(file))"
        :model-value="draftOf(keyOf(file)) ?? file.contents"
        language="toml"
        :read-only="!canEdit"
        :height="420"
        @update:model-value="(value: string) => canEdit && setDraft(keyOf(file), value)"
      />
    </SectionCard>

    <p v-if="remoteContents.length === 0 && remoteErrors.length === 0" class="ak-muted">
      {{
        filesOnHost
          ? t("No files have been read from the host yet.")
          : gitRepo
            ? t("No files have been read from the repo yet.")
            : t("This sync defines its file contents in the UI: see the Config tab.")
      }}
    </p>
  </div>
</template>

<style scoped>
.sync-info {
  min-width: 0;
}

.sync-info__error {
  margin: 0;
  max-height: 360px;
  overflow: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.sync-info__dirty {
  gap: 8px;
}
</style>
