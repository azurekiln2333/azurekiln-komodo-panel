<script setup lang="ts">
/**
 * Marks a resource created from a template. Ported from
 * `komodo-main/ui/src/components/template-marker.tsx`.
 */
import { LayoutTemplate } from "lucide-vue-next";
import type { UsableResource } from "@/lib/targets";
import { useI18n } from "@/i18n";

withDefaults(
  defineProps<{
    type: UsableResource;
    size?: number;
  }>(),
  { size: 13 },
);

const { t } = useI18n();
</script>

<template>
  <span class="template-marker" :title="t('resources.sectionTemplate')">
    <LayoutTemplate :size="size" />
  </span>
</template>

<style scoped>
.template-marker {
  display: inline-flex;
  align-items: center;
  color: var(--accent-text);
  opacity: 0.8;
}
</style>
