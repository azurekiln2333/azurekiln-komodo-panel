<script setup lang="ts">
/**
 * Unresolved-alerts dropdown in the topbar.
 *
 * Hidden entirely when there are no open alerts (Komodo does the same) so the
 * topbar stays quiet in a healthy install. Polls on Core's monitoring interval
 * clamped to 3s..60s, since Core itself only re-evaluates alerts that often.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { AlertTriangle } from "@/ui/ak-icons";

const { t } = useI18n();

const open = ref(false);
const root = ref<HTMLElement | null>(null);

const coreInfo = useRead("GetCoreInfo", {}) as unknown as { data?: unknown };
const alertsQuery = useRead(
  "ListAlerts",
  { query: { resolved: false } },
  { refetchInterval: 15_000 },
) as unknown as { data?: unknown };

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

interface AlertRow {
  id?: string;
  severity?: string;
  target?: { type?: string; id?: string };
  data?: { type?: string };
  ts?: number;
}

const alerts = computed<AlertRow[]>(() => {
  const data = unwrap<{ alerts?: AlertRow[] }>(alertsQuery.data);
  return data?.alerts ?? [];
});

void coreInfo;

function onDocPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Escape") open.value = false;
}

watch(open, (isOpen) => {
  if (isOpen) {
    document.addEventListener("pointerdown", onDocPointerDown);
    document.addEventListener("keydown", onKey);
  } else {
    document.removeEventListener("pointerdown", onDocPointerDown);
    document.removeEventListener("keydown", onKey);
  }
});

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocPointerDown);
  document.removeEventListener("keydown", onKey);
});

function severityTone(severity: string | undefined): string {
  if (severity === "Critical") return "is-danger";
  if (severity === "Warning") return "is-warning";
  return "is-primary";
}

function alertTitle(alert: AlertRow): string {
  const type = alert.data?.type ?? "Alert";
  const target = alert.target?.id ? ` · ${alert.target.id}` : "";
  return `${type}${target}`;
}
</script>

<template>
  <div v-if="alerts.length" ref="root" class="ak-menu-wrap">
    <button
      class="ak-icon-btn topbar-alert-btn"
      type="button"
      :aria-label="t('alerts.open', { count: alerts.length })"
      :aria-expanded="open"
      :title="t('alerts.open', { count: alerts.length })"
      @click="open = !open"
    >
      <AlertTriangle class="ak-ico" :size="20" aria-hidden="true" />
      <span class="topbar-badge">{{ alerts.length }}</span>
    </button>

    <Transition name="ak-dropdown-pop">
      <div v-if="open" class="ak-menu topbar-pop" role="menu">
        <div class="topbar-pop-head ak-muted ak-small">
          {{ t("alerts.unresolved", { count: alerts.length }) }}
        </div>
        <div class="topbar-pop-body ak-scroll">
          <RouterLink
            v-for="(alert, index) in alerts"
            :key="alert.id ?? index"
            class="ak-menu-item"
            :to="alert.id ? `/alerts/${alert.id}` : '/alerts'"
            @click="open = false"
          >
            <span class="ak-badge" :class="severityTone(alert.severity)">
              {{ alert.severity ?? t("alerts.unknown") }}
            </span>
            <span class="ak-grow ak-truncate">{{ alertTitle(alert) }}</span>
          </RouterLink>
        </div>
        <RouterLink to="/alerts" class="topbar-pop-foot" @click="open = false">
          {{ t("alerts.viewAll") }}
        </RouterLink>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.topbar-alert-btn {
  position: relative;
}

.topbar-badge {
  position: absolute;
  top: 2px;
  right: 2px;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border-radius: var(--ak-radius-full);
  background: var(--ak-danger);
  color: var(--ak-surface);
  font-size: 10px;
  font-weight: 700;
  line-height: 15px;
  text-align: center;
}

.topbar-pop {
  min-width: 300px;
  padding: 0;
}

.topbar-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--ak-border);
}

.topbar-pop-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 320px;
  padding: 6px;
  overflow-y: auto;
}

.topbar-pop-foot {
  display: block;
  padding: 9px 12px;
  border-top: 1px solid var(--ak-border);
  color: var(--ak-primary-text);
  font-size: var(--ak-fs-sm);
  font-weight: 600;
  text-align: center;
  text-decoration: none;
}

.topbar-pop-foot:hover {
  background: var(--ak-hover);
  text-decoration: none;
}
</style>
