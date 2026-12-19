/**
 * `Info.Hash`: compare the hash / message of the last applied sync with
 * the commit which produced the pending updates.
 */
<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "@/i18n";
import HashCompare from "@/components/common/HashCompare.vue";
import { useFullResourceSync } from "./index";

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const sync = useFullResourceSync(props.id);
const info = computed(() => sync.value?.info);
</script>

<template>
  <HashCompare
    v-if="info?.pending_hash"
    :last-hash="info.last_sync_hash"
    :last-message="info.last_sync_message"
    :last-label="t('synced')"
    :latest-hash="info.pending_hash"
    :latest-message="info.pending_message"
  />
</template>
