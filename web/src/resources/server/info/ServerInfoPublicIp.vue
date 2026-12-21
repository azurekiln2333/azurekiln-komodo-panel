<script setup lang="ts">
/**
 * Public IP of a Server, with a copy button.
 *
 * Mirrors `ServerComponents.Info.PublicIp` from
 * `komodo-main/ui/src/resources/server/index.tsx`: the value is the
 * Server's `info.public_ip`, or "unknown" when the Periphery could not
 * resolve one. The IP is plain text; the copy affordance is a real
 * focusable button so it is reachable from the keyboard too.
 */
import { computed } from "vue";
import { Globe } from "@/ui/ak-icons";
import { CopyButton } from "@/ui";
import { useI18n } from "@/i18n";
import { useServer } from "../hooks";
import { tr } from "../labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const server = useServer(() => props.id);
const publicIp = computed(() => server.value?.info.public_ip);
</script>

<template>
  <span class="server-info-badge">
    <Globe :size="14" aria-hidden="true" />
    <span :class="{ 'ak-mono': !!publicIp }">
      {{ publicIp || tr("common.unknown") }}
    </span>
    <CopyButton
      v-if="publicIp"
      :content="publicIp"
      :label="t('nav.apiDocs')"
      size="sm"
    />
  </span>
</template>

<style scoped>
.server-info-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  font-size: 12px;
}

.ak-mono {
  font-family: var(--mono);
}
</style>
