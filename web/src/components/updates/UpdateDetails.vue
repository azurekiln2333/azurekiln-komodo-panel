<script setup lang="ts">
/**
 * Full detail view of one Update (used by the `/updates/:id` page and by the
 * modal).
 *
 * Fetches `GetUpdate` itself so it works standalone. Every text section is
 * keyed off the update's own logs: each stage shows its command, its stdout
 * and its stderr (ANSI expanded / sanitised by `UpdateLog`), plus the
 * operator, target, start time, duration and the shareable link.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import {
  fmtDateWithMinutes,
  fmtDuration,
  fmtUpperCamelcase,
  fmtVersion,
  versionIsNone,
} from "@/components/permissions/utils";
import SectionCard from "@/ui/SectionCard.vue";
import CopyButton from "@/ui/CopyButton.vue";
import DiffEditor from "@/ui/DiffEditor.vue";
import ResourceIcon from "@/components/common/ResourceIcon.vue";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import UpdateLog from "./UpdateLog.vue";
import UpdateStatusBadge from "./UpdateStatusBadge.vue";
import { tUpdate } from "./i18n";

const props = defineProps<{
  updateId: string;
}>();

const { t } = useI18n();

const update = useRead(
  "GetUpdate",
  () => ({ id: props.updateId }),
  { refetchInterval: 10_000, placeholderData: "keepPrevious" },
).data;

const isSystem = computed(() => update.value?.target.type === "System");
const hasVersion = computed(
  () => !!update.value?.version && !versionIsNone(update.value.version),
);
const duration = computed(() => {
  const value = update.value;
  if (!value) return "";
  return value.end_ts
    ? fmtDuration(value.start_ts, value.end_ts)
    : tUpdate("updates.ongoing");
});
const shareLink = computed(() => {
  if (typeof window === "undefined") return "";
  return `${window.location.origin}/updates/${props.updateId}`;
});
/**
 * Who ran the update: Core's `username`, its `operator` id, or the
 * `Procedure` / `Github` / `Auto Redeploy` marker it sets for
 * automatic runs. A raw user id is rendered as a user link; an id
 * with no known username still reads as a user, not as a bare hash.
 *
 * `username` is filled in by Core but is not part of the `GetUpdate`
 * response type, so it is read through an explicit widening.
 */
const operatorUsername = computed(
  () =>
    (update.value as (Types.Update & { username?: string }) | undefined)
      ?.username,
);
const operatorLabel = computed(
  () => operatorUsername.value || update.value?.operator || "",
);
const operatorIsUser = computed(() => {
  const value = update.value;
  if (!value?.operator) return false;
  if (operatorUsername.value) return true;
  // Core sets these three markers instead of a user id.
  return !["Procedure", "Github", "Auto Redeploy"].includes(value.operator);
});
const showDiff = computed(
  () => !!update.value?.prev_toml && !!update.value?.current_toml,
);
const logs = computed(() => update.value?.logs ?? []);
</script>

<template>
  <div class="update-details">
    <div v-if="!update" class="ak-muted update-details-loading">
      {{ t("common.loading") }}
    </div>

    <template v-else>
      <header class="update-details-head">
        <div class="update-details-title">
          <h2>
            {{ fmtUpperCamelcase(update.operation) }}
            <span v-if="hasVersion" class="update-details-version">
              {{ fmtVersion(update.version) }}
            </span>
          </h2>
          <span v-if="update.no_op" class="ak-muted ak-small">{{ t("updates.noOp") }}</span>
        </div>
        <UpdateStatusBadge
          :status="update.status"
          :success="update.success"
          :no-op="update.no_op"
        />
      </header>

      <div class="update-details-meta">
        <ResourceLink
          v-if="!isSystem && update.target"
          :type="update.target.type"
          :id="update.target.id"
          :icon-size="15"
          class="update-details-target"
        />
        <span v-else class="update-details-system ak-muted">
          <ResourceIcon type="System" :size="15" />
          <span>{{ t("updates.operatorSystem") }}</span>
        </span>

        <RouterLink
          v-if="operatorLabel && operatorIsUser"
          class="update-details-link"
          :to="`/users/${update.operator}`"
        >
          <span>{{ operatorLabel }}</span>
        </RouterLink>
        <span v-else-if="operatorLabel" class="ak-muted ak-small">
          {{ operatorLabel }}
        </span>

        <span class="ak-muted ak-small">{{ fmtDateWithMinutes(new Date(update.start_ts)) }}</span>
        <span class="ak-muted ak-small">
          {{ t("updates.duration") }}: {{ duration }}
        </span>
        <CopyButton
          :content="shareLink"
          :label="tUpdate('updates.shareLink')"
          as-button
          size="sm"
        />
      </div>

      <SectionCard v-if="showDiff" :title="tUpdate('updates.changesMade')">
        <DiffEditor
          :original="update.prev_toml ?? ''"
          :modified="update.current_toml ?? ''"
          language="toml"
        />
      </SectionCard>

      <SectionCard :title="t('updates.logs')">
        <div v-if="logs.length" class="update-details-logs">
          <SectionCard
            v-for="(log, index) in logs"
            :key="index"
            :title="log.stage || `${tUpdate('updates.stage')} ${index + 1}`"
          >
            <template #titleRight>
              <span class="ak-muted ak-small update-details-stage-meta">
                <span>{{ index + 1 }} / {{ logs.length }}</span>
                <span aria-hidden="true">·</span>
                <span>{{ fmtDuration(log.start_ts, log.end_ts) }}</span>
              </span>
            </template>

            <div class="update-details-log-body">
              <div v-if="log.command" class="update-details-block">
                <span class="ak-label">{{ tUpdate('updates.command') }}</span>
                <pre class="update-details-config">{{ log.command }}</pre>
              </div>
              <div v-if="log.stdout" class="update-details-block">
                <span class="ak-label">{{ tUpdate('updates.stdout') }}</span>
                <UpdateLog :log="log.stdout" />
              </div>
              <div v-if="log.stderr" class="update-details-block">
                <span class="ak-label">{{ tUpdate('updates.stderr') }}</span>
                <UpdateLog :log="log.stderr" />
              </div>
              <div
                v-if="!log.command && !log.stdout && !log.stderr"
                class="ak-muted ak-small"
              >
                {{ tUpdate("updates.noLogOutput") }}
              </div>
            </div>
          </SectionCard>
        </div>
        <p v-else class="ak-muted ak-small">
          {{ tUpdate("updates.noLogOutput") }}
        </p>
      </SectionCard>
    </template>
  </div>
</template>

<style scoped>
.update-details {
  display: grid;
  gap: 16px;
  min-width: 0;
}
.update-details-loading { padding: 24px 0; }
.update-details-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  min-width: 0;
}
.update-details-title { display: grid; gap: 4px; min-width: 0; }
.update-details-title h2 { margin: 0; font-size: 20px; font-weight: 650; overflow-wrap: anywhere; }
.update-details-version { color: var(--muted); font-weight: 500; }
.update-details-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  min-width: 0;
}
.update-details-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  color: var(--accent-text);
  font-size: 13px;
  text-decoration: none;
}
.update-details-link span { overflow-wrap: anywhere; }
.update-details-link:hover { text-decoration: underline; }
.update-details-target { min-width: 0; max-width: 100%; color: var(--accent-text); font-size: 13px; }
.update-details-system { display: inline-flex; align-items: center; gap: 6px; }
.update-details-logs { display: grid; gap: 12px; min-width: 0; }
.update-details-stage-meta { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.update-details-log-body { display: grid; gap: 10px; min-width: 0; }
.update-details-block { display: grid; gap: 4px; min-width: 0; }
.update-details-config {
  margin: 0;
  padding: 10px 12px;
  width: 100%;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel-2);
  font-family: "JetBrains Mono", "SF Mono", "Cascadia Code", Consolas, monospace;
  font-size: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
