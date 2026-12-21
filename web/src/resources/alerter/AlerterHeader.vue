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
const alerter = useAlerter(props.id);

const enabled = computed(() => !!alerter?.info?.enabled);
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
