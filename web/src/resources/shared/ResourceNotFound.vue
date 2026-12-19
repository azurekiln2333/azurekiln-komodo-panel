<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceNotFound } from "./ResourceNotFound.vue";
</script>

<script setup lang="ts">
/**
 * The 404 page of the resource engine. A `type` naming a resource shows its
 * icon and a "Back" button to the list; without one (an unknown first path
 * segment, eg. a typo or `/settings/...`) it renders the bare 404 block.
 *
 * Ported from `komodo-main/ui/src/resources/not-found.tsx`.
 */
import { computed } from "vue";
import { useRouter } from "vue-router";
import { ArrowLeft, CircleSlash } from "lucide-vue-next";
import type { UsableResource } from "@/lib/targets";
import { usableResourcePath } from "@/lib/targets";
import { useI18n } from "@/i18n";
import { Button } from "@/ui";
import ResourceIcon from "./ResourceIcon.vue";

const props = withDefaults(
  defineProps<{
    /** The resource type, when the path named one. */
    type: UsableResource | string | undefined;
    /** Override the heading (eg. a bad sub-page). */
    title?: string;
    /** Override the description. */
    message?: string;
  }>(),
  {},
);

const { t } = useI18n();
const router = useRouter();

const heading = computed(() => {
  if (props.title) return props.title;
  const label = props.type
    ? t(`resources.types.${props.type}`)
    : undefined;
  return label
    ? `${label} - ${t("resources.notFound")}`
    : t("resources.notFound");
});

const description = computed(
  () => props.message ?? t("resources.resourceNotFoundHint"),
);

function back() {
  const type = props.type;
  if (type) {
    void router.push(
      `/${usableResourcePath(type as UsableResource)}`,
    );
  } else void router.push("/");
}
</script>

<template>
  <section class="resource-not-found" role="alert">
    <div class="resource-not-found-head">
      <Button
        v-if="type"
        size="sm"
        variant="default"
        @click="back"
      >
        <ArrowLeft :size="14" />
        {{ t("common.back") }}
      </Button>
    </div>

    <div class="resource-not-found-body">
      <span class="resource-not-found-icon">
        <ResourceIcon v-if="type" :type="type" :size="32" />
        <CircleSlash v-else :size="32" />
      </span>
      <div class="resource-not-found-text">
        <h1 class="resource-not-found-title">{{ heading }}</h1>
        <p class="resource-not-found-message">{{ description }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.resource-not-found {
  display: grid;
  gap: 16px;
  padding: 8px 0;
}

.resource-not-found-head {
  display: flex;
  justify-content: flex-start;
}

.resource-not-found-body {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.resource-not-found-icon {
  display: inline-grid;
  place-items: center;
  color: var(--muted);
}

.resource-not-found-text {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.resource-not-found-title {
  color: var(--text);
  font-size: 18px;
  font-weight: 650;
  line-height: 1.4;
  overflow-wrap: anywhere;
}

.resource-not-found-message {
  color: var(--muted);
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}
</style>
