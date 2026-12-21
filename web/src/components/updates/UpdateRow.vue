<script setup lang="ts">
/**
 * One update row in a list.
 *
 * Shows the operation, an optional version pill, the target resource link
 * (or a System chip) and the start time. Clicking opens the update detail
 * (emits `open`); a child `ResourceLink` click is stopped so it navigates to
 * the resource instead.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { usableResourcePath } from "@/lib/targets";
import {
  fmtDate,
  fmtUpperCamelcase,
  fmtVersion,
  versionIsNone,
} from "@/components/permissions/utils";
import ResourceIcon from "@/components/common/ResourceIcon.vue";
import UpdateStatusBadge from "./UpdateStatusBadge.vue";

const props = withDefaults(
  defineProps<{
    /** Row from `ListUpdates`. */
    update: Types.UpdateListItem;
    /** Alternate row tint. */
    accent?: boolean;
    /** Show the target line (the updates page and the sections use it). */
    showTarget?: boolean;
    /** Show the operator line. */
    showOperator?: boolean;
  }>(),
  { accent: false, showTarget: true, showOperator: false },
);

const emit = defineEmits<{
  (e: "open", id: string): void;
}>();

const { t } = useI18n();

const isSystem = computed(() => props.update.target.type === "System");
const hasVersion = computed(
  () => !!props.update.version && !versionIsNone(props.update.version),
);
const targetPath = computed(() => {
  const target = props.update.target;
  if (target.type === "System") return "";
  return `/${usableResourcePath(target.type)}/${target.id}`;
});

function open() {
  emit("open", props.update.id);
}
</script>

<template>
  <div class="update-row" :class="{ accent: props.accent }" @click="open">
    <div class="update-row-main">
      <div class="update-row-left">
        <span class="update-row-op">{{ fmtUpperCamelcase(props.update.operation) }}</span>
        <span v-if="hasVersion" class="ak-badge sm">{{ fmtVersion(props.update.version) }}</span>
        <span v-if="props.update.no_op" class="ak-muted ak-small">{{ t("updates.noOp") }}</span>
      </div>
      <div class="update-row-right">
        <UpdateStatusBadge
          :status="props.update.status"
          :success="props.update.success"
          :no-op="props.update.no_op"
          hide-dot
        />
        <span class="ak-muted ak-small update-row-date">{{ fmtDate(new Date(props.update.start_ts)) }}</span>
      </div>
    </div>

    <div v-if="props.showTarget || props.showOperator" class="update-row-secondary">
      <RouterLink
        v-if="!isSystem"
        class="update-row-target"
        :to="targetPath"
        @click.stop
      >
        <ResourceIcon :type="props.update.target.type" :size="14" />
        <span>{{ props.update.target.type }} · {{ props.update.target.id }}</span>
      </RouterLink>
      <span v-else class="update-row-target ak-muted">
        <ResourceIcon type="System" :size="14" />
        <span>{{ t("updates.operatorSystem") }}</span>
      </span>

      <span v-if="props.showOperator" class="ak-muted ak-small update-row-operator">
        {{ props.update.username || props.update.operator }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.update-row {
  display: grid;
  gap: 4px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border);
  cursor: pointer;
  transition: background 150ms ease;
}
.update-row:hover { background: var(--hover); }
.update-row.accent { background: var(--panel-2); }

.update-row-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}
.update-row-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.update-row-op {
  font-size: 13px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.update-row-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.update-row-date { white-space: nowrap; }

.update-row-secondary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}
.update-row-target {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--accent-text);
  font-size: 12.5px;
  text-decoration: none;
}
.update-row-target span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.update-row-target:hover { text-decoration: underline; }
.update-row-target.ak-muted { color: var(--muted); }
.update-row-operator { white-space: nowrap; }

@media (prefers-reduced-motion: reduce) {
  .update-row { transition: none; }
}
</style>
