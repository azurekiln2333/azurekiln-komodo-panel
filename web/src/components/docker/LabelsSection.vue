<script setup lang="ts">
/**
 * Key=value chips (docker labels, network/volume options).
 *
 * Long value sets are searchable when `searchable` is set, matching the
 * Komodo `DockerOptions` + `DockerLabelsSection` pair: a container's
 * compose labels run to dozens of entries and the one you want is never
 * the first.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    options: Array<[string, string]>;
    /** Show the label search box above the chips. */
    searchable?: boolean;
    /** Section title (defaults to "Labels"). */
    title?: string;
  }>(),
  { searchable: false },
);

const { t } = useI18n();
const search = ref("");

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase();
  if (!term) return props.options;
  return props.options.filter(
    ([key, value]) =>
      key.toLowerCase().includes(term) || value.toLowerCase().includes(term),
  );
});
</script>

<template>
  <section v-if="options.length" class="labels-section">
    <header class="labels-head">
      <h3 class="labels-title">{{ title ?? t("docker.labels") }}</h3>
      <input
        v-if="searchable"
        v-model="search"
        class="ak-input labels-search"
        type="search"
        :placeholder="t('docker.searchLabels')"
        :aria-label="t('docker.searchLabels')"
        autocomplete="off"
        spellcheck="false"
      />
    </header>

    <div class="labels-grid">
      <span
        v-for="[key, value] in filtered"
        :key="key"
        class="label-chip"
        :title="`${key}=${value}`"
      >
        <span class="label-key">{{ key }}</span>
        <span class="label-eq">=</span>
        <span class="label-value">{{ value }}</span>
      </span>
      <p v-if="!filtered.length" class="ak-small ak-muted">
        {{ t("common.noResults") }}
      </p>
    </div>
  </section>
</template>

<style scoped>
.labels-section {
  display: grid;
  gap: 10px;
}

.labels-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.labels-title {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
}

.labels-search {
  width: min(320px, 100%);
}

.labels-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.label-chip {
  display: inline-flex;
  align-items: baseline;
  max-width: 100%;
  padding: 2px 8px;
  font-size: 12px;
  border-radius: 6px;
  background: var(--panel-3);
  border: 1px solid var(--border);
}

.label-key {
  color: var(--muted);
  font-family: var(--mono);
}

.label-eq {
  margin: 0 4px;
  color: var(--faint);
}

.label-value {
  color: var(--text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 240px;
}
</style>
