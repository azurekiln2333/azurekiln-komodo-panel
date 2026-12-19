<template>
  <Teleport to="body">
    <Transition name="modal-pop">
      <div
        v-if="modelValue"
        class="modal-backdrop"
        role="presentation"
        @mousedown.self="close"
      >
        <div
          class="modal"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
          @keydown.esc.stop="close"
        >
          <header class="modal-head">
            <h2 class="modal-title">{{ title }}</h2>
            <button
              type="button"
              class="btn btn-ghost modal-close"
              @click="close"
            >
              <X :size="14" aria-hidden="true" />
            </button>
          </header>
          <div class="modal-body">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="modal-foot">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from "vue";
import { X } from "lucide-vue-next";

/**
 * A teleported, transitioned dialog: Escape and backdrop click close it,
 * and the page behind cannot scroll while it is open.
 */
const props = defineProps<{ modelValue: boolean; title?: string }>();
const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();

function close() {
  emit("update:modelValue", false);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape" && props.modelValue) close();
}

function syncBody() {
  document.body.classList.toggle("modal-open", props.modelValue);
}

watch(() => props.modelValue, syncBody);
onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  syncBody();
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  document.body.classList.remove("modal-open");
});
</script>
