<template>
  <div class="cfg-list">
    <div v-for="(item, index) in values" :key="index" class="cfg-list-row">
      <input
        class="ak-input"
        :value="item"
        :placeholder="placeholder"
        :disabled="disabled"
        @input="update(index, $event)"
        @keydown.enter.prevent="emit('add')"
      />
      <button
        v-if="!disabled"
        type="button"
        class="ak-btn is-ghost cfg-list-remove"
        :aria-label="t('resources.common.remove')"
        @click="remove(index)"
      >
        <X :size="14" aria-hidden="true" />
      </button>
    </div>
    <button
      v-if="!disabled"
      type="button"
      class="ak-btn is-ghost cfg-list-add"
      @click="emit('add')"
    >
      + {{ addLabel }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { X } from "@/ui/ak-icons";
import { useResourceT } from "./use-resource-t";

/**
 * An editable list of single-line strings (`links`, `extra_args`): add,
 * edit in place, remove. Order is preserved, empty entries allowed.
 */
withDefaults(
  defineProps<{
    values: string[];
    addLabel: string;
    placeholder?: string;
    disabled?: boolean;
  }>(),
  { placeholder: "", disabled: false },
);

const emit = defineEmits<{
  add: [];
  remove: [index: number];
  update: [index: number, value: string];
}>();

const t = useResourceT();

function update(index: number, event: Event) {
  emit("update", index, (event.target as HTMLInputElement).value);
}

function remove(index: number) {
  emit("remove", index);
}
</script>

<style scoped>
.cfg-list {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.cfg-list-row {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.cfg-list-row .ak-input {
  flex: 1 1 auto;
  min-width: 0;
}

.cfg-list-remove {
  flex: none;
}

.cfg-list-add {
  justify-self: start;
}
</style>
