/**
 * Builder page header: name, provider, and the servers it builds on
 * (a Server builder) or its instance type (Aws).
 */
<script setup lang="ts">
import { computed } from "vue";
import { Wrench } from "@/ui/ak-icons";
import { useI18n } from "@/i18n";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import { useBuilder } from "./index";

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const builder = useBuilder(props.id);

const serverIds = computed(() =>
  builder?.info?.builder_type === "Server"
    ? (builder.info.instance_type ?? "")
        .split(",")
        .slice(0, 3)
        .map((id: string) => id.trim())
        .filter(Boolean)
    : [],
);
</script>

<template>
  <header class="builder-header">
    <div class="builder-header__lead">
      <span class="builder-header__icon" aria-hidden="true">
        <Wrench :size="18" aria-hidden="true" />
      </span>
      <div>
        <h1 class="builder-header__name">{{ builder?.name ?? props.id }}</h1>
        <div class="builder-header__meta">
          <span v-if="builder?.info?.builder_type" class="ak-muted">
            {{ t("Provider") }}: {{ builder.info.builder_type }}
          </span>
          <template v-if="serverIds.length">
            <ResourceLink v-for="serverId in serverIds" :key="serverId" type="Server" :id="serverId" />
          </template>
          <span v-else-if="builder?.info?.instance_type" class="ak-muted">
            {{ builder.info.instance_type }}
          </span>
        </div>
      </div>
    </div>
    <div class="builder-header__actions"><slot name="actions" /></div>
  </header>
</template>
