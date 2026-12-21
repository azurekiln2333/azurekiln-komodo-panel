<template>
  <div class="repo-executions">
    <!-- Clone / Reclone: needs a Server, runs on the Repo's Server -->
    <ConfirmModal
      v-if="cloneVisible"
      :open="cloneOpen"
      :title="cloneTitle"
      :message="cloneMessage"
      :confirm-label="cloneTitle"
      :loading="clonePending || cloning"
      :danger="isCloned"
      @update:open="(v: boolean) => (cloneOpen = v)"
      @confirm="doClone"
    />

    <!-- Pull: only once the repo has been cloned (latest_hash known) -->
    <ConfirmModal
      v-if="pullVisible"
      :open="pullOpen"
      :title="t('resources.repo.executions.pull')"
      :message="pullMessage"
      :confirm-label="t('resources.repo.executions.pull')"
      :loading="pullPending || pulling"
      @update:open="(v: boolean) => (pullOpen = v)"
      @confirm="doPull"
    />

    <!-- Build / Cancel Build -->
    <ConfirmModal
      v-if="buildVisible"
      :open="buildOpen"
      :title="buildTitle"
      :message="building ? cancelMessage : buildMessage"
      :confirm-label="buildTitle"
      :loading="building ? cancelPending : buildPending"
      :danger="building"
      @update:open="(v: boolean) => (buildOpen = v)"
      @confirm="confirmBuild"
    />

    <button
      v-if="cloneVisible"
      type="button"
      class="ak-btn is-ghost"
      :disabled="clonePending || cloning"
      :title="cloneTitle"
      @click="cloneOpen = true"
    >
      {{ cloneTitle }}
    </button>

    <button
      v-if="pullVisible"
      type="button"
      class="ak-btn is-ghost"
      :disabled="pullPending || pulling"
      :title="t('resources.repo.executions.pull')"
      @click="pullOpen = true"
    >
      {{ t("resources.repo.executions.pull") }}
    </button>

    <button
      v-if="buildVisible && !building"
      type="button"
      class="ak-btn is-primary"
      :disabled="buildPending"
      :title="t('resources.repo.executions.build')"
      @click="buildOpen = true"
    >
      {{ t("resources.repo.executions.build") }}
    </button>

    <button
      v-if="buildVisible && building"
      type="button"
      class="ak-btn is-danger"
      :disabled="cancelDisabled"
      :title="t('resources.repo.executions.cancel')"
      @click="buildOpen = true"
    >
      {{ t("resources.repo.executions.cancel") }}
    </button>
  </div>
</template>

<script setup lang="ts">
/**
 * Repo execution bar: Clone / Reclone, Pull, Build / Cancel Build.
 *
 * Ported from `komodo-main/ui/src/resources/repo/executions.tsx`:
 *  - Clone / Pull only exist when a Server is attached; Pull only once the
 *    repo has been cloned (`latest_hash` / `cloned_hash` set).
 *  - Build only exists when a Builder is attached and the user has Execute
 *    on the Repo (`usePermissions`). The button flips to Cancel Build while
 *    `GetRepoActionState.building` is true; a Server Builder cannot cancel
 *    (Core decides for an unreadable Builder).
 *  - Every execution re-queries the action state shortly after it is
 *    accepted (`useInvalidateActionStateAfter`) so the buttons show it
 *    running immediately.
 *  - A confirmation modal precedes the actual call, like `ConfirmButton`.
 */
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import {
  useExecute,
  useInvalidateActionStateAfter,
  useListItem,
  usePermissions,
  useRead,
} from "@/lib/hooks";
import { ConfirmModal } from "@/ui";
import { useRepoText } from "./repo-text";

const props = defineProps<{ id: string }>();
const t = useRepoText();

const repo = computed(
  () => useListItem("Repo", props.id) as Types.RepoListItem | undefined,
);
const info = computed(() => repo.value?.info);
const repoName = computed(() => repo.value?.name ?? props.id);

const isCloned = computed(
  () =>
    (info.value?.latest_hash ?? "").length > 0 ||
    (info.value?.cloned_hash ?? "").length > 0,
);

const cloneVisible = computed(() => !!info.value?.server_id);
const pullVisible = computed(() => !!info.value?.server_id && isCloned.value);
const cloneTitle = computed(() =>
  isCloned.value
    ? t("resources.repo.executions.reclone")
    : t("resources.repo.executions.clone"),
);

const actionState = useRead("GetRepoActionState", {
  repo: props.id,
}, { refetchInterval: 5_000 });
const actionData = computed(
  () => actionState.data.value as Types.GetRepoActionStateResponse | undefined,
);
const cloning = computed(() => actionData.value?.cloning ?? false);
const pulling = computed(() => actionData.value?.pulling ?? false);
const building = computed(() => actionData.value?.building ?? false);

const perms = usePermissions({ type: "Repo", id: props.id });
const canExecute = computed(() => perms.value.canExecute);

/* ---------- Builder lookup (to know whether a build is cancellable) ---------- */
const builderId = computed(() => info.value?.builder_id);
const builderList = useRead(
  "ListBuilders",
  { query: { names: [builderId.value ?? ""] } } as never,
  { enabled: computed(() => !!builderId.value) },
).data;
const builder = computed(() => {
  const list = builderList.value as Types.BuilderListItem[] | undefined;
  return list?.find((b) => b.id === builderId.value || b.name === builderId.value);
});
const canCancel = computed(() => builder.value?.info?.builder_type !== "Server");
const buildVisible = computed(() => !!builderId.value && canExecute.value);

/* ---------- updates look-up: a previously cancelled build stays disabled ---------- */
const updates = useRead(
  "ListUpdates",
  {
    query: {
      "target.type": "Repo",
      "target.id": props.id,
    } as never,
    limit: 10,
  } as never,
).data;
const latestBuild = computed(() =>
  ((updates.value as Types.ListUpdatesResponse | undefined)?.updates ?? []).find(
    (u) => u.operation === "BuildRepo",
  ),
);
const latestCancel = computed(() =>
  ((updates.value as Types.ListUpdatesResponse | undefined)?.updates ?? []).find(
    (u) => u.operation === "CancelRepoBuild",
  ),
);
const alreadyCancelled = computed(() => {
  const b = latestBuild.value;
  const c = latestCancel.value;
  return !!(b && c && Number(c.start_ts) > Number(b.start_ts));
});

/* ---------- executions ---------- */
const invalidateActionState = useInvalidateActionStateAfter("GetRepoActionState");

const { mutate: runClone, isPending: clonePending } = useExecute("CloneRepo", {
  onSuccess: () => void invalidateActionState.onSuccess(),
});
const { mutate: runPull, isPending: pullPending } = useExecute("PullRepo", {
  onSuccess: () => void invalidateActionState.onSuccess(),
});
const { mutate: runBuild, isPending: buildPending } = useExecute("BuildRepo", {
  onSuccess: () => void invalidateActionState.onSuccess(),
});
const { mutate: runCancel, isPending: cancelPending } = useExecute(
  "CancelRepoBuild",
  { onSuccess: () => void invalidateActionState.onSuccess() },
);

const cancelDisabled = computed(
  () =>
    !canCancel.value ||
    cancelPending.value ||
    alreadyCancelled.value,
);

/* ---------- confirm dialogs ---------- */
const cloneOpen = ref(false);
const pullOpen = ref(false);
const buildOpen = ref(false);

const cloneMessage = computed(() =>
  isCloned.value
    ? t("resources.repo.executions.confirmReclone", { name: repoName.value })
    : t("resources.repo.executions.confirmClone", { name: repoName.value }),
);
const pullMessage = computed(() =>
  t("resources.repo.executions.confirmPull", { name: repoName.value }),
);
const buildTitle = computed(() =>
  building.value
    ? t("resources.repo.executions.cancel")
    : t("resources.repo.executions.build"),
);
const buildMessage = computed(() =>
  t("resources.repo.executions.confirmBuild", { name: repoName.value }),
);
const cancelMessage = computed(() =>
  t("resources.repo.executions.confirmCancel", { name: repoName.value }),
);

function doClone() {
  runClone({ repo: props.id });
  cloneOpen.value = false;
}

function doPull() {
  runPull({ repo: props.id });
  pullOpen.value = false;
}

function confirmBuild() {
  if (building.value) {
    if (!cancelDisabled.value) runCancel({ repo: props.id });
  } else if (!buildPending.value) {
    runBuild({ repo: props.id });
  }
  buildOpen.value = false;
}

/** Exposed so a parent header can render / hide the bar as a whole. */
defineExpose({
  cloneVisible,
  pullVisible,
  buildVisible,
  cloning,
  pulling,
  building,
});
</script>

<style scoped>
.repo-executions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
