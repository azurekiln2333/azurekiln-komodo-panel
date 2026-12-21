<script setup lang="ts">
/**
 * Updates dropdown: in-progress executions plus the most recent finished ones.
 *
 * The unseen dot follows the user's `last_update_view` timestamp — opening the
 * menu stamps it through `SetLastSeenUpdate`, exactly like Komodo, so the dot
 * survives a reload.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { useRead, useUser, useWrite } from "@/lib/hooks";
import { Bell } from "@/ui/ak-icons";

const { t } = useI18n();

const open = ref(false);
const root = ref<HTMLElement | null>(null);

const updatesQuery = useRead("ListUpdates", {}) as unknown as { data?: unknown };
const userQuery = useUser() as unknown as { data?: unknown };

const setLastSeen = useWrite("SetLastSeenUpdate") as unknown as {
  mutate: (params: Record<string, never>) => void;
};

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

interface UpdateRow {
  id?: string;
  operation?: string;
  status?: string;
  start_ts?: number;
  end_ts?: number;
}

interface UserRow {
  last_update_view?: number;
}

const updates = computed(() => {
  const data = unwrap<{ updates?: UpdateRow[] }>(updatesQuery.data);
  return (data?.updates ?? []).filter((update) => update.status !== "NoOp");
});

const user = computed(() => unwrap<UserRow>(userQuery.data));

const hasUnseen = computed(() => {
  const lastOpened = user.value?.last_update_view ?? 0;
  return updates.value.some((update) => (update.start_ts ?? 0) > lastOpened);
});

/** Running updates first, then the newest finished ones. */
const visible = computed(() =>
  [...updates.value]
    .sort((a, b) => {
      const aRunning = a.status === "InProgress" ? 1 : 0;
      const bRunning = b.status === "InProgress" ? 1 : 0;
      if (aRunning !== bRunning) return bRunning - aRunning;
      return (b.start_ts ?? 0) - (a.start_ts ?? 0);
    })
    .slice(0, 20),
);

function toggle() {
  open.value = !open.value;
  if (open.value) setLastSeen.mutate({});
}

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
</script>

<template>
  <div ref="root" class="ak-menu-wrap">
    <button
      class="ak-icon-btn topbar-update-btn"
      type="button"
      :aria-label="t('updates.title')"
      :aria-expanded="open"
      :title="t('updates.title')"
      @click="toggle"
    >
      <Bell class="ak-ico" :size="20" aria-hidden="true" />
      <span v-if="hasUnseen" class="topbar-dot" aria-hidden="true" />
    </button>

    <Transition name="ak-dropdown-pop">
      <div v-if="open" class="ak-menu topbar-pop" role="menu">
        <div class="topbar-pop-head ak-muted ak-small">{{ t("updates.title") }}</div>
        <div class="topbar-pop-body ak-scroll">
          <RouterLink
            v-for="(update, index) in visible"
            :key="update.id ?? index"
            class="ak-menu-item"
            :to="update.id ? `/updates/${update.id}` : '/updates'"
            @click="open = false"
          >
            <span class="ak-grow ak-truncate">
              {{ update.operation ?? t("updates.unknown") }}
            </span>
            <span class="ak-badge">{{ update.status ?? "—" }}</span>
          </RouterLink>
          <p v-if="!visible.length" class="ak-small ak-muted pop-empty">
            {{ t("updates.none") }}
          </p>
        </div>
        <RouterLink to="/updates" class="topbar-pop-foot" @click="open = false">
          {{ t("updates.viewAll") }}
        </RouterLink>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.topbar-update-btn {
  position: relative;
}

.topbar-dot {
  position: absolute;
  top: 7px;
  right: 7px;
  width: 7px;
  height: 7px;
  border-radius: var(--ak-radius-full);
  background: var(--ak-primary);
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

.pop-empty {
  padding: 12px 8px;
  text-align: center;
}
</style>
