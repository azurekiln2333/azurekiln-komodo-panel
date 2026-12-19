<template>
  <StatusBadge
    :label="state ?? t('resources.common.unknown')"
    :tone="tone"
    :dot="state !== undefined"
  />
</template>

<script setup lang="ts">
/**
 * Repo state badge: Ok / Failed / Cloning / Pulling / Building / Unknown.
 *
 * Ported from `komodo-main/ui/src/resources/repo/index.tsx` (`State`) and
 * `lib/color.ts` (`repoStateIntention`). Reads the list item so it keeps
 * updating from the same 15s poll as the Repo table / header.
 */
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { StatusBadge, type StatusTone } from "@/ui";
import { useListItem } from "@/lib/hooks";
import { useRepoText } from "./repo-text";
import { repoStateIntention } from "../build/resource-kit";

const props = defineProps<{ id: string }>();
const t = useRepoText();

const item = computed(
  () => useListItem("Repo", props.id) as Types.RepoListItem | undefined,
);
const state = computed(() => item.value?.info?.state);

/** Map Komodo's colour intention onto the AzureKiln status tone. */
const TONE_BY_INTENTION: Record<string, StatusTone> = {
  Good: "idle",
  Warning: "warning",
  Critical: "error",
  Unknown: "unknown",
  Neutral: "unknown",
  None: "unknown",
};

const tone = computed<StatusTone>(
  () => TONE_BY_INTENTION[repoStateIntention(state.value)] ?? "unknown",
);
</script>
