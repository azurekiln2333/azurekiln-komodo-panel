<script setup lang="ts">
/**
 * Scrolling log viewport with auto-scroll and a jump-to-bottom button.
 *
 * Mirrors the reference `LogViewer`: while the operator has not scrolled away
 * from the bottom, new output keeps the viewport pinned there (threshold 50px,
 * so a tracker tick does not fight the user). Once they scroll up, auto-scroll
 * pauses and the jump button appears. Each line is `content-visibility: auto`
 * so a 5000-line tail does not cost 5000 layout passes.
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { logLineToHtml } from "./log-html";

const props = withDefaults(
  defineProps<{
    log: string | undefined;
    autoScroll?: boolean;
    /** Viewport height; the default fills a page minus its chrome. */
    height?: string;
  }>(),
  { autoScroll: true, height: "max(200px, calc(100vh - 320px))" },
);

const { t } = useI18n();

const viewport = ref<HTMLElement | null>(null);
const atBottom = ref(true);

const lines = computed(() => (props.log ? props.log.split("\n") : []));

function onScroll() {
  const el = viewport.value;
  if (!el) return;
  const threshold = 50;
  atBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < threshold;
}

function scrollToBottom() {
  const el = viewport.value;
  if (!el) return;
  el.scrollTop = el.scrollHeight;
  atBottom.value = true;
}

watch(
  () => props.log,
  () => {
    if (props.autoScroll && atBottom.value) {
      nextTick(() => {
        const el = viewport.value;
        if (el) el.scrollTop = el.scrollHeight;
      });
    }
  },
);

onBeforeUnmount(() => {
  atBottom.value = true;
});
</script>

<template>
  <div class="log-viewer">
    <div
      ref="viewport"
      class="log-viewer-scroll thin-scroll"
      :style="{ height }"
      @scroll.passive="onScroll"
    >
      <pre v-if="lines.length" class="log-pre"><span
        v-for="(line, index) in lines"
        :key="index"
        class="log-line"
        v-html="logLineToHtml(line) || '&nbsp;'"
      /></pre>
      <p v-else class="log-viewer-empty">{{ t("logs.none") }}</p>
    </div>

    <button
      v-if="!atBottom"
      class="icon-btn log-viewer-scroll-btn"
      type="button"
      :aria-label="t('logs.scrollToBottom')"
      :title="t('logs.scrollToBottom')"
      @click="scrollToBottom"
    >
      <svg
        class="icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6M12 3v12" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.log-pre {
  display: block;
}

.log-line {
  display: block;
}
</style>
