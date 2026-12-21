<script setup lang="ts">
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{ tag?: Types.Tag; name?: string; color?: Types.TagColor; loading?: boolean }>(),
  { loading: false },
);
const { t } = useI18n();

function colorClass(): string {
  const color = props.tag?.color ?? props.color;
  if (!color) return "tag-slate";
  return `tag-${String(color).toLowerCase()}`;
}
</script>

<template>
  <span class="tag-chip" :class="colorClass()">
    <template v-if="props.tag?.name || props.name">{{ props.tag?.name ?? props.name }}</template>
    <span v-else-if="props.loading" class="ak-muted">…</span>
    <span v-else class="ak-muted">{{ t("common.unknown") }}</span>
  </span>
</template>

<style scoped>
.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  background: var(--panel-3);
  color: var(--text-2);
}
.tag-red, .tag-lightred, .tag-darkred,
.tag-rose, .tag-lightrose, .tag-darkrose { background: var(--danger-weak); color: var(--danger); }
.tag-orange, .tag-amber, .tag-yellow,
.tag-lightorange, .tag-darkorange, .tag-lightamber, .tag-darkamber,
.tag-lightyellow, .tag-darkyellow { background: var(--warn-weak); color: var(--warn); }
.tag-green, .tag-lightgreen, .tag-darkgreen,
.tag-emerald, .tag-lightemerald, .tag-darkemerald,
.tag-lime, .tag-lightlime, .tag-darklime { background: var(--ok-weak); color: var(--ok); }
.tag-blue, .tag-lightblue, .tag-darkblue,
.tag-sky, .tag-lightsky, .tag-darksky,
.tag-cyan, .tag-lightcyan, .tag-darkcyan,
.tag-teal, .tag-lightteal, .tag-darkteal,
.tag-indigo, .tag-lightindigo, .tag-darkindigo,
.tag-purple, .tag-lightpurple, .tag-darkpurple,
.tag-violet, .tag-lightviolet, .tag-darkviolet,
.tag-fuchsia, .tag-lightfuchsia, .tag-darkfuchsia,
.tag-pink, .tag-lightpink, .tag-darkpink { background: var(--accent-weak); color: var(--accent-text); }
.tag-slate, .tag-lightslate, .tag-darkslate { background: var(--panel-3); color: var(--text-2); }
</style>
