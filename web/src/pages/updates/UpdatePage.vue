<script setup lang="ts">
/**
 * Single update page (`/updates/:id`).
 *
 * Reuses `UpdateDetails` (the same component the modal renders) so the
 * standalone page and the drawer can never drift, and adds the page chrome:
 * a back-to-list action and (when the update names a resource) a shortcut to
 * that resource.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead, useSetTitle } from "@/lib/hooks";
import { usableResourcePath } from "@/lib/targets";
import { PageFrame } from "@/ui";
import { useRouter } from "vue-router";
import UpdateDetails from "@/components/updates/UpdateDetails.vue";
import { tUpdate } from "@/components/updates/i18n";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const router = useRouter();
useSetTitle("updates.detail");

const read = useRead(
  "GetUpdate",
  () => ({ id: props.id }),
  { refetchInterval: 10_000, placeholderData: "keepPrevious" },
);
const update = read.data;
const pending = read.isPending;

const missing = computed(() => !update.value && !pending.value);
const targetPath = computed(() => {
  const target = update.value?.target;
  if (!target || target.type === "System") return undefined;
  return `/${usableResourcePath(target.type)}/${target.id}`;
});
</script>

<template>
  <PageFrame :title="t('updates.detail')">
    <template #actions>
      <button
        type="button"
        class="ak-btn is-sm is-ghost"
        @click="router.push('/updates')"
      >
        {{ t("common.back") }}
      </button>
      <RouterLink v-if="targetPath" class="ak-btn is-sm is-ghost" :to="targetPath">
        {{ tUpdate("updates.targetResource") }}
      </RouterLink>
    </template>

    <div class="update-page">
      <p v-if="missing" class="ak-muted">
        {{ tUpdate("updates.notFound") }}
      </p>
      <UpdateDetails v-else :update-id="props.id" />
    </div>
  </PageFrame>
</template>

<style scoped>
.update-page { min-width: 0; }
</style>
