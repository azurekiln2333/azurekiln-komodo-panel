<script setup lang="ts">
/**
 * Omni-search spotlight (`Shift+S`).
 *
 * One modal that searches everything: pages, all eleven resource types by
 * name/id, and Docker containers. Results are grouped, keyboard navigable
 * (Up/Down/Enter/Escape) and filtering is case-insensitive substring so a
 * partial id still hits.
 *
 * The "clear on close" preference is persisted exactly like Komodo's, since an
 * operator who re-opens search to tab-complete a route does not want their
 * last query wiped.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { SIDEBAR_RESOURCES, usableResourcePath } from "@/lib/targets";
import type { UsableResource } from "@/lib/targets";

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: "update:open", value: boolean): void }>();

const { t } = useI18n();
const router = useRouter();

interface OmniResult {
  id: string;
  group: string;
  title: string;
  kind?: string;
  to: string;
}

const query = ref("");
const activeIndex = ref(0);
const inputEl = ref<HTMLInputElement | null>(null);
const listEl = ref<HTMLElement | null>(null);
const clearOnClose = ref(true);

const STORAGE_KEY = "azurekiln.komodo.omnisearch.clearOnClose";

onMounted(() => {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored != null) clearOnClose.value = stored === "true";
});

/* ---- pages ---- */

const pages = computed<OmniResult[]>(() => [
  { id: "page-dashboard", group: t("nav.overview"), title: t("nav.dashboard"), to: "/" },
  { id: "page-containers", group: t("nav.overview"), title: t("nav.containers"), to: "/containers" },
  { id: "page-terminals", group: t("nav.overview"), title: t("nav.terminals"), to: "/terminals" },
  { id: "page-stats", group: t("nav.overview"), title: t("nav.stats"), to: "/stats" },
  { id: "page-alerts", group: t("nav.notifications"), title: t("nav.alerts"), to: "/alerts" },
  { id: "page-updates", group: t("nav.notifications"), title: t("nav.updates"), to: "/updates" },
  { id: "page-schedules", group: t("nav.operations"), title: t("nav.schedules"), to: "/schedules" },
  { id: "page-settings", group: t("nav.operations"), title: t("nav.settings"), to: "/settings" },
]);

/* ---- resource lists ---- */

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

interface ResourceRow {
  id?: string;
  name?: string;
}

const listQueries = SIDEBAR_RESOURCES.map((type) => ({
  type,
  query: useRead(`List${type}s` as never, { query: {} } as never, {
    enabled: props.open,
  }) as unknown as { data?: unknown },
}));

const resourceResults = computed<OmniResult[]>(() => {
  const out: OmniResult[] = [];
  for (const { type, query: q } of listQueries) {
    const rows = unwrap<ResourceRow[]>(q.data) ?? [];
    const path = usableResourcePath(type as UsableResource);
    for (const row of rows) {
      const id = row.id ?? row.name;
      const name = row.name ?? row.id;
      if (!id || !name) continue;
      out.push({
        id: `${type}-${id}`,
        group: t("nav.resourceGroup", { type }),
        title: name,
        kind: type,
        to: `/${path}/${encodeURIComponent(id)}`,
      });
    }
  }
  return out;
});

/* ---- containers ---- */

interface ContainerRow {
  server?: string;
  name?: string;
}

const containerQuery = useRead("ListDockerContainers" as never, {} as never, {
  enabled: props.open,
}) as unknown as { data?: unknown };

const containerResults = computed<OmniResult[]>(() => {
  const rows = unwrap<ContainerRow[]>(containerQuery.data) ?? [];
  const out: OmniResult[] = [];
  for (const row of rows) {
    if (!row.server || !row.name) continue;
    out.push({
      id: `container-${row.server}-${row.name}`,
      group: t("nav.containers"),
      title: row.name,
      kind: row.server,
      to: "/containers",
    });
  }
  return out;
});

/* ---- filtering + grouping ---- */

function matches(item: OmniResult, needle: string): boolean {
  return (
    item.title.toLowerCase().includes(needle) ||
    item.kind?.toLowerCase().includes(needle) === true ||
    item.group.toLowerCase().includes(needle)
  );
}

const grouped = computed<Array<{ group: string; items: OmniResult[] }>>(() => {
  const needle = query.value.trim().toLowerCase();
  const all = [...pages.value, ...containerResults.value, ...resourceResults.value];
  const filtered = needle ? all.filter((item) => matches(item, needle)) : all;

  const order: string[] = [];
  const map = new Map<string, OmniResult[]>();
  for (const item of filtered) {
    if (!map.has(item.group)) {
      map.set(item.group, []);
      order.push(item.group);
    }
    map.get(item.group)!.push(item);
  }
  return order.map((group) => ({
    group,
    items: map.get(group)!.slice(0, 12),
  }));
});

const flat = computed(() => grouped.value.flatMap((group) => group.items));

watch(query, () => {
  activeIndex.value = 0;
});

function onGlobalKey(event: KeyboardEvent) {
  if (!props.open) return;
  if (event.key === "Escape") {
    event.preventDefault();
    close();
  }
}

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      query.value = "";
      activeIndex.value = 0;
      nextTick(() => inputEl.value?.focus());
      document.addEventListener("keydown", onGlobalKey);
    } else {
      document.removeEventListener("keydown", onGlobalKey);
      if (clearOnClose.value) query.value = "";
    }
  },
);

onBeforeUnmount(() => {
  document.removeEventListener("keydown", onGlobalKey);
});

function close() {
  emit("update:open", false);
}

function persistClearOnClose(value: boolean) {
  clearOnClose.value = value;
  localStorage.setItem(STORAGE_KEY, String(value));
}

function onInputKey(event: KeyboardEvent) {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    activeIndex.value = Math.min(flat.value.length - 1, activeIndex.value + 1);
    scrollActive();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    activeIndex.value = Math.max(0, activeIndex.value - 1);
    scrollActive();
  } else if (event.key === "Enter") {
    event.preventDefault();
    const item = flat.value[activeIndex.value];
    if (item) go(item);
  }
}

function scrollActive() {
  nextTick(() => {
    listEl.value
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex.value}"]`)
      ?.scrollIntoView({ block: "nearest" });
  });
}

function go(item: OmniResult) {
  close();
  router.push(item.to);
}
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-pop">
      <div
        v-if="open"
        class="omni-backdrop"
        @click.self="close"
      >
        <section class="omni-panel" role="dialog" aria-modal="true" :aria-label="t('search.title')">
          <div class="omni-input-row">
            <svg
              class="icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.2-3.2" />
            </svg>
            <input
              ref="inputEl"
              v-model="query"
              class="omni-input"
              type="text"
              :placeholder="t('search.placeholder')"
              :aria-label="t('search.placeholder')"
              autocomplete="off"
              spellcheck="false"
              @keydown="onInputKey"
            />
            <span class="kbd">esc</span>
          </div>

          <div class="omni-options">
            <label class="checkbox small">
              <input
                type="checkbox"
                :checked="clearOnClose"
                @change="persistClearOnClose(($event.target as HTMLInputElement).checked)"
              />
              {{ t("search.clearOnClose") }}
            </label>
          </div>

          <div ref="listEl" class="omni-list thin-scroll">
            <template v-if="flat.length">
              <div v-for="group in grouped" :key="group.group" class="omni-group">
                <div class="omni-group-label">{{ group.group }}</div>
                <button
                  v-for="item in group.items"
                  :key="item.id"
                  class="omni-item"
                  :class="{ 'is-active': flat.indexOf(item) === activeIndex }"
                  type="button"
                  :data-index="flat.indexOf(item)"
                  @mouseenter="activeIndex = flat.indexOf(item)"
                  @click="go(item)"
                >
                  <span class="omni-item-title">{{ item.title }}</span>
                  <span v-if="item.kind" class="omni-item-kind">{{ item.kind }}</span>
                </button>
              </div>
            </template>

            <p v-else class="omni-empty">{{ t("search.nothingFound") }}</p>
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>
