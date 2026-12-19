<template>
  <div class="cfg-list">
    <div v-for="(item, index) in values" :key="index" class="cfg-list-row">
      <input
        class="field-input"
        :value="item"
        :placeholder="placeholder"
        :disabled="disabled"
        @input="update(index, $event)"
        @keydown.enter.prevent="emit('add')"
      />
      <button
        v-if="!disabled"
        type="button"
        class="btn btn-ghost cfg-list-remove"
        :aria-label="t('resources.common.remove')"
        @click="remove(index)"
      >
        <X :size="14" aria-hidden="true" />
      </button>
    </div>
    <button
      v-if="!disabled"
      type="button"
      class="btn btn-ghost cfg-list-add"
      @click="emit('add')"
    >
      + {{ addLabel }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { X } from "lucide-vue-next";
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
