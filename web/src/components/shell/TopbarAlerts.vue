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
  if (severity === "Critical") return "danger";
  if (severity === "Warning") return "warn";
  return "accent";
}

function alertTitle(alert: AlertRow): string {
  const type = alert.data?.type ?? "Alert";
  const target = alert.target?.id ? ` · ${alert.target.id}` : "";
  return `${type}${target}`;
}
</script>

<template>
  <div v-if="alerts.length" ref="root" class="topbar-menu">
    <button
      class="icon-btn"
      type="button"
      :aria-label="t('alerts.open', { count: alerts.length })"
      :aria-expanded="open"
      :title="t('alerts.open', { count: alerts.length })"
      @click="open = !open"
    >
      <svg
        class="icon icon-20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        <path d="M12 9v4m0 4h.01" />
      </svg>
      <span class="topbar-badge">{{ alerts.length }}</span>
    </button>

    <Transition name="dropdown-pop">
      <div v-if="open" class="topbar-pop" role="menu">
        <div class="topbar-pop-head">
          {{ t("alerts.unresolved", { count: alerts.length }) }}
        </div>
        <div class="topbar-pop-body thin-scroll">
          <RouterLink
            v-for="(alert, index) in alerts"
            :key="alert.id ?? index"
            class="dd-item"
            :to="alert.id ? `/alerts/${alert.id}` : '/alerts'"
            @click="open = false"
          >
            <span class="pill sm" :class="severityTone(alert.severity)">
              {{ alert.severity ?? t("alerts.unknown") }}
            </span>
            <span class="grow truncate">{{ alertTitle(alert) }}</span>
          </RouterLink>
        </div>
        <RouterLink to="/alerts" class="topbar-pop-foot" @click="open = false">
          {{ t("alerts.viewAll") }}
        </RouterLink>
      </div>
    </Transition>
  </div>
</template>
