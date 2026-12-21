<script setup lang="ts">
/**
 * The header block of an individual resource page: the type's own page header
 * (state, source, last sync, …), its info rows, the external links of its
 * config, the tags and the description editor.
 *
 * Ported from the `ResourceHeader` of `komodo-main/ui/src/pages/resource.tsx`:
 * the type's bundle supplies `ResourcePageHeader` (which renders the name and
 * the rename / delete actions), `Info` (the small info rows) and
 * `useResourceLinks`.
 */
import { computed } from "vue";
import { Link2 } from "@/ui/ak-icons";
import type { UsableResource } from "@/lib/targets";
import { usePermissions } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import ResourceDescription from "./ResourceDescription.vue";
import ResourceTags from "./ResourceTags.vue";
import { useResourceComponents } from "./registry";
import { componentSlotEntries } from "./types";

const props = defineProps<{
  type: UsableResource;
  id: string;
}>();

const { t } = useI18n();

const components = useResourceComponents(() => props.type);

const permissions = usePermissions({ type: props.type, id: props.id });
const canWrite = computed(() => permissions.value.canWrite);

/** The type's own header: name, state, rename and delete. */
const pageHeader = computed(() => components.value?.ResourcePageHeader);

/** The small info rows the bundle declares (a map, or one component). */
const infoEntries = computed(() =>
  componentSlotEntries(components.value?.Info),
);

/** The full resource, for its description and links. */
const full = computed(() =>
  components.value?.useFull?.(props.id) as
    | { description?: string; tags?: string[] }
    | undefined,
);

const description = computed(() => full.value?.description);

const links = computed(
  () =>
    components.value?.useResourceLinks?.(
      full.value as never,
    ) ?? [],
);

const tags = computed(() => full.value?.tags ?? []);

</script>

<template>
  <div class="resource-header">
    <div class="resource-header-top">
      <component :is="pageHeader" v-if="pageHeader" :id="id" />

      <div v-if="infoEntries.length" class="resource-header-info">
        <component
          :is="Info"
          v-for="[key, Info] in infoEntries"
          :key="key"
          :id="id"
        />
      </div>

      <ul v-if="links.length" class="resource-header-links">
        <li v-for="link in links" :key="link">
          <a :href="link" target="_blank" rel="noopener noreferrer">
            <Link2 :size="13" />
            <span>{{ link }}</span>
          </a>
        </li>
      </ul>

      <div class="resource-header-tags">
        <span v-if="!tags.length" class="ak-small ak-muted">
          {{ t("resources.sectionTags") }}:
        </span>
        <ResourceTags
          :type="type"
          :id="id"
          :tags="tags"
          click-to-delete
          :disabled="!canWrite"
          with-picker
        />
      </div>
    </div>

    <ResourceDescription
      :type="type"
      :id="id"
      :description="description"
      :disabled="!canWrite"
    />
  </div>
</template>

<style scoped>
.resource-header {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.resource-header-top {
  display: grid;
  gap: 10px;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel);
}

.resource-header-info {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.resource-header-links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.resource-header-links a {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 320px;
  color: var(--accent);
  font-size: 13px;
  text-decoration: none;
}

.resource-header-links a:hover {
  text-decoration: underline;
}

.resource-header-links span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.resource-header-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
