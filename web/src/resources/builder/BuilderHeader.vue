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
/**
 * `useBuilder` is a synchronous snapshot lookup (`useListItem`), so calling it
 * once in setup freezes whatever the list cache held at mount: on a cold load
 * that is `undefined`, and the header then falls back to the raw id forever.
 * Wrapped in `computed`, the header re-reads the cache when the list lands.
 */
const builder = computed(() => useBuilder(props.id));

const serverIds = computed(() =>
  builder.value?.info?.builder_type === "Server"
    ? (builder.value.info.instance_type ?? "")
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

<style scoped>
/* Rendered inside the Info grid cell of ResourcePage: span the full row. */
.builder-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  grid-column: 1 / -1;
  min-width: 0;
}

.builder-header__lead {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex: 1 1 260px;
  min-width: 0;
}

.builder-header__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  border-radius: var(--ak-radius-md);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
}

.builder-header__name {
  color: var(--ak-ink);
  font-size: 18px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.builder-header__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
  min-width: 0;
  color: var(--ak-muted);
  font-size: 12.5px;
  line-height: 1.6;
}

.builder-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.builder-header__actions:empty {
  display: none;
}
</style>
