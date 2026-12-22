<template>
  <Teleport to="body">
    <Transition name="ak-modal-pop">
      <div
        v-if="modelValue"
        class="ak-modal-backdrop"
        role="presentation"
        @mousedown.self="close"
      >
        <div
          class="ak-modal"
          role="dialog"
          aria-modal="true"
          :aria-label="title"
          tabindex="-1"
          @keydown.esc.stop="close"
        >
          <header class="ak-modal-head">
            <h2 class="ak-modal-title">{{ title }}</h2>
            <button
              type="button"
              class="ak-btn is-ghost cfg-modal-close"
              @click="close"
            >
              <X :size="14" aria-hidden="true" />
            </button>
          </header>
          <div class="ak-modal-body">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="ak-modal-foot">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from "vue";
import { X } from "@/ui/ak-icons";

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
  document.body.classList.toggle("ak-modal-open", props.modelValue);
}

watch(() => props.modelValue, syncBody);
onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  syncBody();
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  document.body.classList.remove("ak-modal-open");
});
</script>

<style scoped>
.cfg-modal-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
}
</style>
