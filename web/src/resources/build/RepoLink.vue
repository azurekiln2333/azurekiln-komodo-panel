<template>
  <a
    v-if="href"
    class="repo-link"
    :href="href"
    target="_blank"
    rel="noopener noreferrer"
  >
    <GitBranch :size="14" aria-hidden="true" />
    <span>{{ repo }}</span>
  </a>
  <span v-else class="repo-link">
    <GitBranch :size="14" aria-hidden="true" />
    <span>{{ repo }}</span>
  </span>
</template>

<script setup lang="ts">
/** A repo name linked to its provider page when the URL is known. */
import { GitBranch } from "@/ui/ak-icons";
withDefaults(defineProps<{ repo?: string; href?: string }>(), {
  repo: "",
  href: "",
});
</script>

<style scoped>
.repo-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  font-size: 12.5px;
}

.repo-link > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
