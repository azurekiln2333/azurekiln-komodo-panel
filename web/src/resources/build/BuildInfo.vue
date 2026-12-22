<template>
  <div class="build-info">
    <CfgGroup v-if="remoteError" :label="t('resources.build.info.remoteError')" with-border>
      <p class="ak-hint">{{ remotePath }}</p>
      <pre class="build-error">{{ remoteError }}</pre>
      <button
        v-if="canEdit"
        type="button"
        class="ak-btn is-primary"
        :disabled="writing"
        @click="initializeFile"
      >
        {{ t("resources.build.info.initFile") }}
      </button>
    </CfgGroup>

    <CfgGroup
      v-if="build?.info?.remote_contents"
      :label="remotePath ? `${t('resources.build.info.file')}: ${remotePath}` : t('resources.build.info.file')"
      with-border
    >
      <template #actions>
        <button type="button" class="ak-btn is-ghost" @click="show = !show">
          {{ show ? "−" : "+" }}
        </button>
      </template>
      <div v-if="show" class="build-file">
        <CfgCode
          :model-value="draft ?? remoteContents"
          language="dockerfile"
          :readonly="!canEdit"
          @update:model-value="(v: string) => (draft = v)"
        />
        <button
          v-if="canEdit && draft !== undefined && draft !== remoteContents"
          type="button"
          class="ak-btn is-primary"
          :disabled="writing"
          @click="writeContents"
        >
          {{ t("resources.build.info.write") }}
        </button>
      </div>
    </CfgGroup>

    <CfgGroup
      v-if="build?.config"
      :label="t('resources.build.info.builtDockerfile')"
      :description="builtDescription"
      with-border
    >
      <CfgCode
        v-if="builtView === 'shown'"
        :model-value="builtContents"
        language="dockerfile"
        readonly
      />
    </CfgGroup>

    <CfgGroup
      v-if="lastBuild && lastBuild.logs.length > 0"
      :label="t('resources.build.info.lastBuildLogs')"
      with-border
    >
      <div v-for="(log, i) in lastBuild.logs" :key="i" class="build-log-stage">
        <header class="build-log-head">
          <strong>{{ log.stage }}</strong>
          <span class="ak-hint">
            {{ t("resources.common.stage") }} {{ i + 1 }} / {{ lastBuild.logs.length }}
            <template v-if="log.start_ts"> · {{ fmtDuration(log.start_ts, log.end_ts) }}</template>
          </span>
        </header>
        <div v-if="log.command" class="build-log-block">
          <span class="build-log-label">{{ t("resources.common.command") }}</span>
          <pre class="build-log-command">{{ log.command }}</pre>
        </div>
        <div v-if="log.stdout" class="build-log-block">
          <span class="build-log-label">{{ t("resources.common.stdout") }}</span>
          <UpdateLog :log="log.stdout" />
        </div>
        <div v-if="log.stderr" class="build-log-block">
          <span class="build-log-label">{{ t("resources.common.stderr") }}</span>
          <UpdateLog :log="log.stderr" />
        </div>
      </div>
    </CfgGroup>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { usePermissions, useRead, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import UpdateLog from "@/components/updates/UpdateLog.vue";
import CfgCode from "./CfgCode.vue";
import CfgGroup from "./CfgGroup.vue";
import { useResourceT } from "./use-resource-t";
import {
  DEFAULT_BUILD_DOCKERFILE_CONTENTS,
  fmtDuration,
  getRunUpdateQuery,
} from "./resource-kit";

const props = defineProps<{ id: string }>();
const t = useResourceT();

const perms = usePermissions({ type: "Build", id: props.id }) as unknown as { canWrite?: boolean };

const buildResp = useRead(
  "GetBuild",
  { build: props.id },
  { refetchInterval: 30_000 },
);
const build = computed(
  () =>
    buildResp.data.value as unknown as
      | { config?: Types.BuildConfig; info?: Types.BuildInfo; name?: string }
      | undefined,
);

const canEdit = computed(
  () =>
    !!perms?.canWrite &&
    (!!build.value?.config?.files_on_host ||
      !!build.value?.config?.repo ||
      !!build.value?.config?.linked_repo),
);

const recent = useRead("ListUpdates", {
  query: getRunUpdateQuery({ type: "Build", id: props.id }, "RunBuild" as never),
});
const lastId = computed(() => recent.data.value?.updates?.[0]?.id ?? "");
const lastUpdateResponse = useRead(
  "GetUpdate",
  { id: lastId.value },
  { enabled: computed(() => !!lastId.value) },
);
const lastBuild = computed(() => lastUpdateResponse.data.value);

const remotePath = computed(() => build.value?.info?.remote_path);
const remoteContents = computed(() => build.value?.info?.remote_contents ?? "");
const remoteError = computed(() => build.value?.info?.remote_error);
const builtContents = computed(() => build.value?.info?.built_contents ?? "");

const builtView = computed(() => {
  if (!builtContents.value) return "none";
  return builtContents.value === remoteContents.value ? "same" : "shown";
});
const builtDescription = computed(() =>
  builtView.value === "same"
    ? t("resources.build.info.sameFile")
    : t("resources.build.info.lastSuccessful"),
);

const draft = ref<string | undefined>(undefined);
const show = ref(true);

const { mutateAsync: writeFile, isPending: writing } = useWrite(
  "WriteBuildFileContents",
  {
    onSuccess: (res: { success?: boolean }) => {
      toast(
        res?.success
          ? t("resources.build.info.written")
          : t("resources.build.info.writeFailed"),
        res?.success ? "success" : "error",
      );
    },
  },
);

function writeContents() {
  if (!build.value?.name || draft.value === undefined) return;
  void writeFile({ build: build.value.name, contents: draft.value });
}

function initializeFile() {
  if (!build.value?.name) return;
  void writeFile({
    build: build.value.name,
    contents: DEFAULT_BUILD_DOCKERFILE_CONTENTS,
  });
}
</script>

<style scoped>
.build-info {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.rp-info-grid > .build-info {
  grid-column: 1 / -1;
}

.build-error {
  margin: 0;
  padding: 10px 12px;
  overflow: auto;
  border-radius: var(--ak-radius-sm);
  background: var(--ak-danger-soft);
  color: var(--ak-danger);
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-small);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.build-file {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.build-file .ak-btn {
  justify-self: start;
}

.build-log-stage {
  display: grid;
  gap: 10px;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface);
}

.build-log-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.build-log-block {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.build-log-label {
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  font-weight: 600;
}

.build-log-command {
  margin: 0;
  padding: 8px 10px;
  overflow: auto;
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-small);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
