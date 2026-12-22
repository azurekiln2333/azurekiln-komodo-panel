/**
 * Alerter page header: name, enabled / disabled state, endpoint type.
 */
<script setup lang="ts">
import { computed } from "vue";
import { Bell } from "@/ui/ak-icons";
import { useI18n } from "@/i18n";
import { StatusBadge } from "@/ui";
import { useAlerter } from "./index";

const props = defineProps<{ id: string }>();
const { t } = useI18n();
/**
 * `useAlerter` is a synchronous snapshot lookup (`useListItem`), so calling it
 * once in setup freezes whatever the list cache held at mount: on a cold load
 * that is `undefined`, and the header then falls back to the raw id forever.
 * Wrapped in `computed`, the header re-reads the cache when the list lands.
 */
const alerter = computed(() => useAlerter(props.id));

const enabled = computed(() => !!alerter.value?.info?.enabled);
</script>

<template>
  <header class="alerter-header">
    <div class="alerter-header__lead">
      <span class="alerter-header__icon" aria-hidden="true">
        <Bell :size="18" aria-hidden="true" />
      </span>
      <div>
        <h1 class="alerter-header__name">{{ alerter?.name ?? props.id }}</h1>
        <div class="alerter-header__meta">
          <StatusBadge
            :label="enabled ? t('Enabled') : t('Disabled')"
            :tone="enabled ? 'running' : 'error'"
          />
          <span v-if="alerter?.info?.endpoint_type" class="ak-muted">
            {{ alerter.info.endpoint_type }}
          </span>
        </div>
      </div>
    </div>
    <div class="alerter-header__actions"><slot name="actions" /></div>
  </header>
</template>

<style scoped>
/* Rendered inside the Info grid cell of ResourcePage: span the full row. */
.alerter-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  grid-column: 1 / -1;
  min-width: 0;
}

.alerter-header__lead {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex: 1 1 260px;
  min-width: 0;
}

.alerter-header__icon {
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

.alerter-header__name {
  color: var(--ak-ink);
  font-size: 18px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.alerter-header__meta {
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

.alerter-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.alerter-header__actions:empty {
  display: none;
}
</style>
