<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceTags } from "./ResourceTags.vue";
</script>

<script setup lang="ts">
/**
 * The tag chips of a resource, plus the picker that adds / creates tags.
 *
 * Ported from `komodo-main/ui/src/resources/tags.tsx` (which exports the
 * `ResourceTags` chips and the `AddResourceTags` picker). Both write through
 * `UpdateResourceMeta`, so a tag never needs the config form to be saved.
 */
import { computed, ref } from "vue";
import { MinusCircle, Plus } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import type { UsableResource } from "@/lib/targets";
import { tagColor } from "@/lib/color";
import { useInvalidate, useRead, useWrite } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import TagBadge from "@/components/common/TagBadge.vue";

const props = withDefaults(
  defineProps<{
    type: UsableResource;
    id: string;
    /** The tag ids the resource has (from `List<Type>`s). */
    tags?: string[];
    /** Clicking a chip removes it. */
    clickToDelete?: boolean;
    disabled?: boolean;
    /** Show the "add tag" control. */
    withPicker?: boolean;
  }>(),
  { clickToDelete: false, disabled: false, withPicker: false, tags: () => [] },
);

const { t } = useI18n();
const invalidate = useInvalidate();

/** Every tag, for the labels and the picker. */
const allTagsQuery = useRead("ListTags", {}) as unknown as {
  data: { value?: Types.Tag[] };
};

const allTags = computed(() => allTagsQuery.data.value ?? []);

function tagOf(id: string) {
  return allTags.value.find((tag) => tag._id?.$oid === id);
}

const { mutate: updateMeta } = useWrite("UpdateResourceMeta", {
  onSuccess: () => {
    invalidate([`List${props.type}s`], ["ListTags"]);
  },
}) as unknown as { mutate: (params: Record<string, unknown>) => void };

const { mutateAsync: createTag } = useWrite("CreateTag") as unknown as {
  mutateAsync: (params: { name: string }) => Promise<Types.Tag>;
};

function removeTag(tagId: string) {
  if (props.disabled || !props.clickToDelete) return;
  updateMeta({
    target: { type: props.type, id: props.id },
    tags: props.tags.filter((tag) => tag !== tagId),
  });
}

// ---- the picker ----------------------------------------------------------

const pickerOpen = ref(false);
const search = ref("");

const available = computed(() => {
  const needle = search.value.trim().toLowerCase();
  return allTags.value
    .filter((tag) => !props.tags.includes(tag._id?.$oid ?? ""))
    .filter(
      (tag) => !needle || (tag.name ?? "").toLowerCase().includes(needle),
    );
});

const canCreate = computed(() => {
  const name = search.value.trim();
  return (
    name.length > 0 &&
    !allTags.value.some(
      (tag) => (tag.name ?? "").toLowerCase() === name.toLowerCase(),
    )
  );
});

function addTag(tagId: string) {
  updateMeta({
    target: { type: props.type, id: props.id },
    tags: [...props.tags, tagId],
  });
  search.value = "";
  pickerOpen.value = false;
}

async function create() {
  const name = search.value.trim();
  if (!name) return;
  const tag = await createTag({ name });
  const id = tag._id?.$oid;
  if (id) addTag(id);
  invalidate(["ListTags"]);
}
</script>

<template>
  <div class="resource-tags">
    <TagBadge
      v-for="tagId in tags"
      :key="tagId"
      :name="tagOf(tagId)?.name"
      :color="tagColor(tagOf(tagId)?.color)"
      :loading="!tagOf(tagId) && !allTags.length"
      :removable="clickToDelete && !disabled"
      small
      @remove="removeTag(tagId)"
    />

    <span v-if="!tags.length && !withPicker" class="ak-small ak-muted">
      {{ t("resources.sectionTags") }}: {{ t("common.none") }}
    </span>

    <div v-if="withPicker && !disabled" class="resource-tags-picker">
      <button
        type="button"
        class="ak-btn is-sm is-ghost"
        :aria-expanded="pickerOpen"
        :aria-label="t('tags.filter')"
        :title="t('resources.sectionTags')"
        @click="pickerOpen = !pickerOpen"
      >
        <Plus :size="13" />
      </button>

      <Transition name="ak-dropdown-pop">
        <div v-if="pickerOpen" class="resource-tags-pop">
          <input
            v-model="search"
            class="ak-input is-sm"
            type="text"
            :placeholder="t('tags.search')"
            :aria-label="t('tags.search')"
            autocomplete="off"
            spellcheck="false"
            autofocus
            @keydown.enter.prevent="canCreate ? create() : undefined"
          />
          <button
            v-for="tag in available"
            :key="tag._id?.$oid"
            type="button"
            class="resource-tags-option"
            @click="addTag(tag._id?.$oid ?? '')"
          >
            <span
              class="resource-tags-dot"
              :style="{ background: tagColor(tag.color) }"
              aria-hidden="true"
            />
            {{ tag.name }}
          </button>
          <button
            v-if="canCreate"
            type="button"
            class="resource-tags-option is-create"
            @click="create"
          >
            <Plus :size="12" />
            {{ t("tags.create") }} “{{ search.trim() }}”
          </button>
          <p v-if="!available.length && !canCreate" class="ak-small ak-muted resource-tags-empty">
            {{ t("tags.none") }}
          </p>
        </div>
      </Transition>
    </div>

    <span v-if="clickToDelete && !disabled" class="resource-tags-hint ak-small ak-muted">
      <MinusCircle :size="12" />
    </span>
  </div>
</template>

<style scoped>
.resource-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.resource-tags-picker {
  position: relative;
  display: inline-flex;
}

.resource-tags-pop {
  position: absolute;
  z-index: 40;
  top: calc(100% + 6px);
  left: 0;
  width: 240px;
  max-height: 260px;
  overflow: auto;
  padding: 8px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow-pop, 0 12px 32px rgb(15 23 42 / 18%));
}

.resource-tags-pop .ak-input {
  width: 100%;
  margin-bottom: 6px;
}

.resource-tags-option {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-xs);
  background: transparent;
  color: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.resource-tags-option:hover {
  background: var(--hover);
}

.resource-tags-dot {
  flex: none;
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.resource-tags-empty {
  padding: 8px;
  text-align: center;
}

.resource-tags-option.is-create {
  color: var(--accent-text);
  font-weight: 600;
}

.resource-tags-hint {
  display: inline-flex;
  align-items: center;
}
</style>
