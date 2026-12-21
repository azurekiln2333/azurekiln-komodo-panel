<script setup lang="ts">
/**
 * `CheckStackForUpdate` — ask Core to compare every service's image with the
 * registry. A write request (it doesn't create an Update), so it goes through
 * `useWrite` and the lists are invalidated by hand.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useInvalidate, useWrite, usePermissions } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button } from "@/ui";
import { useStack } from "../use-stack";

const props = withDefaults(
  defineProps<{
    id: string;
    /** Renders the button's label as text instead of an icon button. */
    withLabel?: boolean;
  }>(),
  { withLabel: true },
);

const { t } = useI18n();
const inv = useInvalidate();
const stack = useStack(() => props.id);
const perms = usePermissions({ type: "Stack", id: props.id });
const canExecute = computed(() => perms.value.canExecute);

const { mutate: check, isPending } = useWrite("CheckStackForUpdate", {
  onSuccess: () => {
    toast(t("stacks.toast.checkedForUpdate"), "info");
    inv(["ListStacks"], ["GetStack"]);
  },
});

const visible = computed(() => canExecute.value && !!stack.data.value);
</script>

<template>
  <Button
    v-if="visible"
    :disabled="isPending"
    :title="t('stacks.executions.checkForUpdate')"
    :variant="withLabel ? 'default' : 'ghost'"
    @click="check({ stack: id })"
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
    {{ withLabel ? t("stacks.executions.check") : "" }}
  </Button>
</template>
