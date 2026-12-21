<script setup lang="ts">
/**
 * `RefreshStackCache` — re-read the Stack's compose files from the host or the
 * repo, updating the cached contents, hash and message. A write request, not
 * an execution.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useInvalidate, useWrite, usePermissions } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button } from "@/ui";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const inv = useInvalidate();
const perms = usePermissions({ type: "Stack", id: props.id });
const canWrite = computed(() => perms.value.canWrite);

const { mutate: refresh, isPending } = useWrite("RefreshStackCache", {
  onSuccess: () => {
    toast(t("stacks.toast.cacheRefreshed"), "success");
    inv(["ListStacks"], ["GetStack"]);
  },
});

const visible = computed(() => canWrite.value);
</script>

<template>
  <Button
    v-if="visible"
    :disabled="isPending"
    :title="t('stacks.executions.refreshCache')"
    @click="refresh({ stack: id })"
  >
    <template #icon-left>
      <svg
        class="ak-icon"
        :class="{ 'ak-spin': isPending }"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M21 12a9 9 0 1 1-3.2-6.9M21 3v6h-6" />
      </svg>
    </template>
    {{ t("stacks.executions.refreshCache") }}
  </Button>
</template>
