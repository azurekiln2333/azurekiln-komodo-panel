<script setup lang="ts">
/**
 * Select a deployed Build version (`ListBuildVersions`).
 *
 * Mirrors `BuildVersionSelector` in
 * `komodo-main/ui/src/resources/deployment/config/image.tsx`: the picker lists
 * the Build's last 50 versions, plus `Latest` (= 0.0.0).
 */
import { computed, ref } from "vue";
import { ChevronsUpDown } from "lucide-vue-next";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { Button } from "@/ui";
import { fmtVersion } from "@/lib/formatting";
import { fmtDate } from "@/components/permissions/utils";
import type { Version } from "@/api/komodo-client/types";

const props = withDefaults(
  defineProps<{
    buildId: string | undefined;
    selected: Version | undefined;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{ "update:selected": [version: Version] }>();

const { t } = useI18n();
const open = ref(false);

const versions = useRead(
  "ListBuildVersions",
  () => ({ build: props.buildId ?? "", limit: 50 }),
  { enabled: computed(() => !!props.buildId) },
);

const label = computed(() =>
  props.selected ? fmtVersion(props.selected) : t("deployment.config.latest"),
);
const list = computed(() => versions.data.value ?? []);
const search = ref("");

const filtered = computed(() => {
  const query = search.value.trim().toLowerCase();
  if (!query) return list.value;
  return list.value.filter(
    (entry) =>
      fmtVersion(entry.version).toLowerCase().includes(query) ||
      fmtDate(new Date(Number(entry.ts))).toLowerCase().includes(query),
  );
});

function selectLatest() {
  emit("update:selected", { major: 0, minor: 0, patch: 0 });
  open.value = false;
}

function selectVersion(version: Version) {
  emit("update:selected", version);
  open.value = false;
}
</script>

<template>
  <div class="build-version" :class="{ 'is-disabled': disabled }">
    <Button :disabled="disabled || !buildId" @click="open = !open">
      {{ label }}
      <template #icon-right>
        <ChevronsUpDown :size="14" />
      </template>
    </Button>

    <div v-if="open" class="build-version__menu" role="listbox">
      <input
        v-model="search"
        class="build-version__search"
        :placeholder="t('common.search')"
        autofocus
      />
      <button type="button" class="build-version__option" @click="selectLatest">
        {{ t("deployment.config.latest") }}
      </button>
      <button
        v-for="entry in filtered"
        :key="`${fmtVersion(entry.version)}-${entry.ts}`"
        type="button"
        class="build-version__option"
        @click="selectVersion(entry.version)"
      >
        <span class="mono">{{ fmtVersion(entry.version) }}</span>
        <span class="muted">{{ fmtDate(new Date(Number(entry.ts))) }}</span>
      </button>
      <p v-if="!filtered.length" class="build-version__empty">{{ t("common.none") }}</p>
    </div>
  </div>
</template>

<style scoped>
.build-version {
  position: relative;
  display: inline-block;
}
.build-version.is-disabled {
  opacity: 0.65;
}
.build-version__menu {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 240px;
  max-height: 280px;
  margin-top: 6px;
  padding: 6px;
  overflow: auto;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-8, 8px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
}
.build-version__search {
  margin-bottom: 4px;
  padding: 5px 8px;
  font: inherit;
  font-size: 0.85rem;
  color: var(--text);
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-4, 4px);
}
.build-version__option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 8px;
  font: inherit;
  font-size: 0.86rem;
  color: var(--text-2);
  text-align: left;
  background: transparent;
  border: none;
  border-radius: var(--radius-4, 4px);
  cursor: pointer;
}
.build-version__option:hover {
  background: var(--hover);
}
.build-version__empty {
  margin: 4px 8px;
  font-size: 0.82rem;
  color: var(--muted);
}
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
}
.muted {
  color: var(--muted);
  font-size: 0.78rem;
}
</style>
