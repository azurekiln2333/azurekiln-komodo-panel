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
  <div ref="root" class="topbar-menu">
    <button
      class="icon-btn"
      type="button"
      :aria-label="t('updates.title')"
      :aria-expanded="open"
      :title="t('updates.title')"
      @click="toggle"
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
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.7 21a2 2 0 0 1-3.4 0" />
      </svg>
      <span v-if="hasUnseen" class="topbar-badge accent" aria-hidden="true" />
    </button>

    <Transition name="dropdown-pop">
      <div v-if="open" class="topbar-pop" role="menu">
        <div class="topbar-pop-head">{{ t("updates.title") }}</div>
        <div class="topbar-pop-body thin-scroll">
          <RouterLink
            v-for="(update, index) in visible"
            :key="update.id ?? index"
            class="dd-item"
            :to="update.id ? `/updates/${update.id}` : '/updates'"
            @click="open = false"
          >
            <span class="grow truncate">
              {{ update.operation ?? t("updates.unknown") }}
            </span>
            <span class="pill sm">{{ update.status ?? "—" }}</span>
          </RouterLink>
          <p v-if="!visible.length" class="small muted pop-empty">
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
.pop-empty {
  padding: 12px 8px;
  text-align: center;
}
</style>
