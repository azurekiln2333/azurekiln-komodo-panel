<script setup lang="ts">
/**
 * "Updates" card for a resource page (Server / Stack / Deployment / ...).
 *
 * Shows the most recent updates of one target and links to the filtered
 * global updates page. `type` / `id` are the resource target; when omitted
 * the section renders nothing, so a page can pass through optional params.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import SectionCard from "@/ui/SectionCard.vue";
import UpdateList from "./UpdateList.vue";

const props = withDefaults(
  defineProps<{
    type?: Types.ResourceTarget["type"];
    id?: string;
    /** Show at most this many rows. */
    max?: number;
    /** Include the attached Build's runs (Deployment pages). */
    buildId?: string;
    /** Show who ran each operation (inner tabs keep the operator line). */
    showOperator?: boolean;
    open?: boolean;
  }>(),
  { max: 10, open: false, showOperator: false },
);

const emit = defineEmits<{
  (e: "open", id: string): void;
}>();

const { t } = useI18n();

const query = computed<Types.ListUpdates["query"]>(() => {
  if (!props.type || !props.id) return undefined;
  if (props.buildId) {
    return {
      $or: [
        { "target.type": props.type, "target.id": props.id },
        {
          "target.type": "Build",
          "target.id": props.buildId,
          operation: {
            $in: [Types.Operation.RunBuild, Types.Operation.CancelBuild],
          },
        },
      ],
    } as Types.ListUpdates["query"];
  }
  return { "target.type": props.type, "target.id": props.id } as Types.ListUpdates["query"];
});

const showAllLink = computed(() =>
  props.type && props.id ? `/updates?type=${props.type}&id=${props.id}` : undefined,
);
</script>

<template>
  <SectionCard
    v-if="query"
    :title="t('updates.title')"
  >
    <template #actions>
      <RouterLink
        v-if="showAllLink"
        class="ak-btn is-sm is-ghost"
        :to="showAllLink"
      >
        {{ t("common.viewAll") }}
      </RouterLink>
    </template>

    <UpdateList
      :query="query"
      :max="props.max"
      :show-all-link="showAllLink"
      :show-target="false"
      :show-operator="props.showOperator"
      @open="emit('open', $event)"
    />
  </SectionCard>
</template>
