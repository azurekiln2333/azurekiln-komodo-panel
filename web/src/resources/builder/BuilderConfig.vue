/**
 * Builder config: dispatches on the builder's `type` tag to the Aws /
 * Server / Url editors (ported from `resources/builder/config/index.tsx`).
 */
<script setup lang="ts">
import { computed } from "vue";
import { useFullBuilder } from "./index";
import AwsBuilderConfig from "./AwsBuilderConfig.vue";
import ServerBuilderConfig from "./ServerBuilderConfig.vue";
import UrlBuilderConfig from "./UrlBuilderConfig.vue";

const props = defineProps<{ id: string }>();
const builder = useFullBuilder(props.id);
const type = computed(() => builder.value?.config?.type);
</script>

<template>
  <AwsBuilderConfig v-if="type === 'Aws'" :id="props.id" />
  <ServerBuilderConfig v-else-if="type === 'Server'" :id="props.id" />
  <UrlBuilderConfig v-else-if="type === 'Url'" :id="props.id" />
</template>
