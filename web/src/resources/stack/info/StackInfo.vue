<script setup lang="ts">
/**
 * The Stack's Info tab: the compose and additional files Core last read (from
 * the host or the repo), editable in place with `WriteStackFileContents`, plus
 * the deployed compose config.
 *
 * A file that Core failed to read is listed with its error and an "Initialize
 * file" action. Editing is only offered for files which live outside the config
 * (files on host, or a git repo): a UI-defined Stack edits its compose text in
 * the Config tab.
 */
import { computed, ref } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useInvalidate, useLocalDraft, usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, Panel, Pill } from "@/ui";
import { canEditStackFiles, languageFromPath } from "../StackFiles";
import { DEFAULT_STACK_FILE_CONTENTS } from "../actions";
import { useStack, useStackListItem } from "../use-stack";
import StackCodeEditor from "../config/StackCodeEditor.vue";
import CopyText from "../config/CopyText.vue";
import RefreshStackCache from "../executions/RefreshStackCache.vue";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const inv = useInvalidate();

const stack = useStack(() => props.id);
const stackItem = useStackListItem(() => props.id);
const perms = usePermissions({ type: "Stack", id: props.id });
const canWrite = computed(() => perms.value.canWrite);

const config = computed(() => stack.data.value?.config);
const info = computed(() => stack.data.value?.info);
const name = computed(() => stack.data.value?.name ?? props.id);

const canEdit = computed(() => canEditStackFiles(config.value, canWrite.value));
const notDown = computed(() => stackItem.value?.info.state !== Types.StackState.Down);

/** Unsaved edits per file path; `undefined` means "not edited". */
const { draft: edits, setDraft: setEdits } = useLocalDraft<
  Record<string, string | undefined>
>({ key: `stack-${props.id}-edits`, defaultValue: {} });

const collapsed = ref<Record<string, boolean>>({});

const remoteContents = computed(() => info.value?.remote_contents ?? []);
const remoteErrors = computed(() => info.value?.remote_errors ?? []);

/** Contents start hidden when there is more than two editors to show. */
const defaultShown = computed(() => remoteContents.value.length < 3);

function isShown(path: string): boolean {
  return collapsed.value[path] === undefined
    ? defaultShown.value
    : !collapsed.value[path];
}

function toggle(path: string) {
  collapsed.value = { ...collapsed.value, [path]: isShown(path) };
}

function setEdit(path: string, contents: string | undefined) {
  setEdits({ ...edits.value, [path]: contents });
}

const { mutateAsync: writeContents, isPending } = useWrite("WriteStackFileContents", {
  onSuccess: (res) => {
    toast(
      res.success ? t("stacks.toast.contentsWritten") : t("stacks.toast.writeFailed"),
      res.success ? "success" : "error",
    );
  },
});

async function write(path: string, contents: string) {
  const res = await writeContents({ stack: name.value, file_path: path, contents });
  if (res.success) setEdit(path, undefined);
  inv(["GetStack"], ["ListStacks"]);
  return res;
}

async function initialize(path: string) {
  await write(path, DEFAULT_STACK_FILE_CONTENTS);
}
</script>

<template>
  <div class="stack-info">
    <Panel :title="t('stacks.info.title')">
      <template #actions>
        <RefreshStackCache :id="props.id" />
      </template>

      <p class="ak-small ak-muted">{{ t("stacks.info.hint") }}</p>

      <!-- Files Core failed to read -->
      <section v-for="error in remoteErrors" :key="`err-${error.path}`" class="stack-info__card">
        <header class="stack-info__head">
          <div class="stack-info__path">
            <span class="ak-muted">{{ t("stacks.info.path") }}</span>
            <code class="ak-mono">{{ error.path }}</code>
            <CopyText :content="error.path" :label="t('stacks.info.path')" />
          </div>
          <Button v-if="canEdit" size="sm" :disabled="isPending" @click="initialize(error.path)">
            {{ t("stacks.info.initializeFile") }}
          </Button>
        </header>
        <pre class="stack-info__error ak-scroll">{{ error.contents }}</pre>
      </section>

      <!-- The files Core last read -->
      <section v-for="file in remoteContents" :key="file.path" class="stack-info__card">
        <header class="stack-info__head" @click="toggle(file.path)">
          <button
            type="button"
            class="stack-info__path stack-info__toggle"
            :aria-expanded="isShown(file.path)"
            @click.stop="toggle(file.path)"
          >
            <span class="ak-muted">{{ t("stacks.info.file") }}</span>
            <code class="ak-mono">{{ file.path }}</code>
            <span class="stack-info__chevron" :class="{ open: isShown(file.path) }" aria-hidden="true">
              <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </button>
          <div class="stack-info__actions" @click.stop>
            <Pill v-if="file.services?.length" small :title="t('stacks.info.forServices')">
              {{ file.services.join(", ") }}
            </Pill>
            <CopyText :content="file.path" :label="t('stacks.info.path')" />
            <template v-if="canEdit">
              <Button
                size="sm"
                variant="ghost"
                :disabled="edits[file.path] === undefined"
                @click="setEdit(file.path, undefined)"
              >
                {{ t("common.reset") }}
              </Button>
              <Button
                size="sm"
                variant="primary"
                :disabled="edits[file.path] === undefined || isPending"
                @click="write(file.path, edits[file.path] ?? file.contents)"
              >
                {{ isPending ? t("common.saving") : t("common.save") }}
              </Button>
            </template>
          </div>
        </header>

        <StackCodeEditor
          v-if="isShown(file.path)"
          :value="edits[file.path] ?? file.contents"
          :language="languageFromPath(file.path) ?? 'yaml'"
          :filename="file.path"
          :read-only="!canEdit"
          height="360px"
          :aria-label="file.path"
          @update:value="setEdit(file.path, $event)"
        />
      </section>

      <p v-if="!remoteContents.length && !remoteErrors.length" class="ak-small ak-muted">
        {{ t("stacks.info.empty") }}
      </p>
    </Panel>

    <!-- Deployed compose config -->
    <Panel v-if="info?.deployed_config && notDown" :title="t('stacks.info.deployedConfig')">
      <p class="ak-small ak-muted">{{ t("stacks.info.deployedConfigHint") }}</p>
      <StackCodeEditor
        :value="info.deployed_config"
        language="yaml"
        read-only
        height="420px"
        :aria-label="t('stacks.info.deployedConfig')"
      />
    </Panel>

    <!-- Deployed file contents -->
    <Panel
      v-if="info?.deployed_contents?.length && notDown"
      :title="t('stacks.info.deployedContents')"
    >
      <section
        v-for="file in info.deployed_contents"
        :key="`deployed-${file.path}`"
        class="stack-info__card"
      >
        <header class="stack-info__head">
          <div class="stack-info__path">
            <span class="ak-muted">{{ t("stacks.info.file") }}</span>
            <code class="ak-mono">{{ file.path }}</code>
          </div>
        </header>
        <StackCodeEditor
          :value="file.contents"
          :language="languageFromPath(file.path) ?? 'yaml'"
          :filename="file.path"
          read-only
          height="300px"
          :aria-label="file.path"
        />
      </section>
    </Panel>

    <p v-if="!canEdit" class="ak-small ak-muted">{{ t("stacks.info.readOnly") }}</p>
  </div>
</template>

<style scoped>
.stack-info {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.stack-info__card {
  display: grid;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel);
}

.stack-info__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.stack-info__path {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-family: var(--mono);
  font-size: 12.5px;
}

.stack-info__toggle {
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
  color: inherit;
  text-align: left;
}

.stack-info__chevron {
  display: inline-flex;
  transition: transform 160ms ease;
}

.stack-info__chevron.open {
  transform: rotate(180deg);
}

.stack-info__chevron .ak-icon {
  width: 14px;
  height: 14px;
}

.stack-info__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.stack-info__error {
  margin: 0;
  padding: 10px;
  overflow: auto;
  border-radius: var(--radius-sm);
  background: var(--danger-weak);
  color: var(--danger);
  font-family: var(--mono);
  font-size: 12.5px;
  white-space: pre-wrap;
}

@media (prefers-reduced-motion: reduce) {
  .stack-info__chevron {
    transition: none;
  }
}
</style>
