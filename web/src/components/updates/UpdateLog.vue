<script setup lang="ts">
/**
 * Log block for one update stage.
 *
 * Renders a log text (stdout / stderr of one update stage) with the ANSI
 * colours expanded to safe HTML (`log-html.ts` handles the escape-sequence
 * expansion and allow-list sanitising), in a fixed-height scroll area.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { logLineToHtml } from "@/components/common/log-html.ts";

const props = withDefaults(
  defineProps<{
    log: string | undefined;
    /** Maximum height of the scroll area. */
    maxHeight?: string;
  }>(),
  { maxHeight: "420px" },
);

const { t } = useI18n();

const lines = computed(() => (props.log ? props.log.split("\n") : []));
</script>

<template>
  <div class="update-log">
    <div
      v-if="lines.length"
      class="update-log-scroll ak-scroll"
      :style="{ maxHeight: props.maxHeight }"
    >
      <pre class="update-log-pre"><span
        v-for="(line, index) in lines"
        :key="index"
        class="update-log-line"
        v-html="logLineToHtml(line) || '&nbsp;'"
      /></pre>
    </div>
    <p v-else class="update-log-empty ak-muted ak-small">{{ t("updates.noLogOutput") }}</p>
  </div>
</template>

<style scoped>
.update-log {
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel-2);
}
.update-log-scroll {
  overflow: auto;
  padding: 10px 12px;
}
.update-log-pre {
  margin: 0;
  font-family: "JetBrains Mono", "SF Mono", "Cascadia Code", Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.update-log-line {
  display: block;
}
.update-log-empty {
  padding: 12px;
}
</style>
