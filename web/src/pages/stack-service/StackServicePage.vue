<script setup lang="ts">
/**
 * The single Stack service page — `/stacks/:id/service/:service`.
 *
 * Mirrors `komodo-main/ui/src/pages/stack-service/index.tsx`:
 *  - header: the service's state (Swarm state or container state + health),
 *    its replicas / status, and links to the containing Stack, Server or
 *    Swarm plus the container's image / ports;
 *  - executions scoped to this one service (`services: [service]`): deploy,
 *    pull, start / stop, pause / unpause, restart, destroy, and
 *    `RunStackService` for a Compose service with a container;
 *  - tabs: Log, Inspect and Terminals.
 */
import { computed, ref } from "vue";
import { useRoute, RouterLink } from "vue-router";
import { useI18n } from "@/i18n";
import { useSetTitle } from "@/lib/hooks";
import {
  Button,
  EntityHeader,
  EntityPage,
  PageFrame,
  PageGuard,
  Pill,
} from "@/ui";
import {
  useStack,
  useStackServices,
  useStackListItem,
} from "@/resources/stack/use-stack";
import { serviceTone, type ServiceTone } from "@/resources/stack/StackServices";
import {
  DeployStack,
  DeployStackIfChanged,
  PullStack,
  StartStopStack,
  PauseUnpauseStack,
  RestartStack,
  DestroyStack,
} from "@/resources/stack/executions";
import RunStackServiceModal from "@/resources/stack/services/RunStackServiceModal.vue";
import StackServiceTabs from "./StackServiceTabs.vue";

/** `serviceTone`'s tones mapped onto `Pill`'s tone names. */
const PILL_TONE: Record<ServiceTone, "ok" | "accent" | "warn" | "danger" | "default"> =
  {
    running: "ok",
    idle: "default",
    building: "accent",
    warning: "warn",
    error: "danger",
    unknown: "default",
  };

const route = useRoute();
const { t } = useI18n();

const stackId = computed(() =>
  String(route.params.stackId ?? route.params.id ?? ""),
);
const serviceName = computed(() => String(route.params.service ?? ""));

const stack = useStack(stackId);
const stackItem = useStackListItem(stackId);
const services = useStackServices(stackId);

const service = computed(() =>
  (services.data.value ?? []).find(
    (candidate) => candidate.service === serviceName.value,
  ),
);

const container = computed(() => service.value?.container);
const swarmService = computed(() => service.value?.swarm_service);

const isSwarm = computed(
  () => !!stackItem.value?.info.swarm_id || !!stack.data.value?.config?.swarm_id,
);
const swarmId = computed(
  () =>
    stackItem.value?.info.swarm_id ?? stack.data.value?.config?.swarm_id ?? "",
);
const swarmName = computed(() => stackItem.value?.info.swarm_name ?? "");
const serverId = computed(
  () =>
    stackItem.value?.info.server_id ?? stack.data.value?.config?.server_id ?? "",
);
const serverName = computed(() => stackItem.value?.info.server_name ?? "");

const stackUnknown = computed(
  () =>
    (stackItem.value?.info.state ?? stack.data.value?.info?.state) === "unknown",
);

const stateText = computed(() => {
  if (swarmService.value?.State) return swarmService.value.State;
  const c = container.value;
  if (c?.state === "running" && c.health === "unhealthy") {
    return t("stacks.services.runningUnhealthy");
  }
  if (c?.state) return c.state;
  return stackUnknown.value ? t("stacks.state.unknown") : t("stacks.services.down");
});

const tone = computed<"ok" | "accent" | "warn" | "danger" | "default">(() =>
  PILL_TONE[
    serviceTone(
      {
        container: container.value,
        swarm_service: swarmService.value,
      },
      stackUnknown.value,
    )
  ],
);

const statusText = computed(() =>
  swarmService.value
    ? t("stacks.service.replicas", { count: swarmService.value.Replicas ?? 0 })
    : container.value?.status || "",
);

const ports = computed(
  () =>
    container.value?.ports?.map(
      (port) => `${port.PublicPort ?? ""}:${port.PrivatePort}/${port.Type}`,
    ) ?? [],
);

const imageText = computed(
  () =>
    container.value?.image ??
    swarmService.value?.Image?.split("@")[0] ??
    "",
);

const runtimeLoaded = computed(
  () => !!service.value || !!container.value || !!swarmService.value,
);

const loadError = computed(() => {
  if (services.error.value) return t("stacks.service.loadFailed");
  if (services.data.value && !service.value && !services.isPending.value) {
    return t("stacks.service.notFound", { name: serviceName.value });
  }
  return "";
});

const runOpen = ref(false);

useSetTitle(() =>
  [stack.data.value?.name ?? stackId.value, serviceName.value]
    .filter(Boolean)
    .join(" | "),
);
</script>

<template>
  <PageFrame>
    <template #breadcrumbs>
      <nav class="stack-service__crumbs ak-small">
        <RouterLink to="/stacks">{{ t("nav.stacks") }}</RouterLink>
        <span aria-hidden="true">/</span>
        <RouterLink :to="`/stacks/${encodeURIComponent(stackId)}`">
          {{ stack.data.value?.name ?? stackId }}
        </RouterLink>
        <span aria-hidden="true">/</span>
        <span class="ak-muted">{{ serviceName }}</span>
      </nav>
    </template>

    <PageGuard
      :loading="services.isPending.value && !services.data.value"
      :error="loadError"
      :retryable="!!services.error.value"
      @retry="services.refetch?.()"
    >
      <EntityPage>
        <template #header>
          <EntityHeader :title="serviceName" :level="1">
            <template #icon>
              <svg
                class="ak-icon ak-icon-lg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </template>

            <template #badges>
              <Pill :tone="tone">{{ stateText }}</Pill>
              <span v-if="statusText" class="ak-small ak-muted">{{ statusText }}</span>
            </template>

            <template #subtitle>
              <span class="stack-service__meta">
                <RouterLink
                  v-if="isSwarm && swarmId"
                  class="ak-small"
                  :to="`/swarms/${encodeURIComponent(swarmId)}`"
                >
                  {{ t("stacks.header.swarm") }}: {{ swarmName || swarmId }}
                </RouterLink>
                <RouterLink
                  v-else-if="serverId"
                  class="ak-small"
                  :to="`/servers/${encodeURIComponent(serverId)}`"
                >
                  {{ t("stacks.header.server") }}: {{ serverName || serverId }}
                </RouterLink>
                <span v-if="imageText" class="ak-mono ak-small ak-muted stack-service__image" :title="imageText">{{ imageText }}</span>
                <span v-if="ports.length" class="ak-mono ak-small ak-muted">
                  {{ ports.join(", ") }}
                </span>
              </span>
            </template>

            <template #actions>
              <div class="stack-service__actions">
                <DeployStack :id="stackId" :service="serviceName" />
                <DeployStackIfChanged :id="stackId" :service="serviceName" />
                <PullStack :id="stackId" :service="serviceName" />
                <StartStopStack :id="stackId" :service="serviceName" />
                <PauseUnpauseStack :id="stackId" :service="serviceName" />
                <RestartStack :id="stackId" :service="serviceName" />
                <DestroyStack :id="stackId" :service="serviceName" />
                <Button
                  v-if="!isSwarm && container"
                  :title="t('stacks.runService.title')"
                  @click="runOpen = true"
                >
                  {{ t("stacks.runService.run") }}
                </Button>
              </div>
            </template>
          </EntityHeader>
        </template>

        <template #tabs>
          <StackServiceTabs
            :stack-id="stackId"
            :service="serviceName"
            :swarm-id="swarmId"
            :swarm="isSwarm"
            :has-runtime="runtimeLoaded"
            :container-state="container?.state"
          />
        </template>
      </EntityPage>
    </PageGuard>

    <RunStackServiceModal
      v-if="runOpen"
      :stack-id="stackId"
      :service="serviceName"
      :open="true"
      @update:open="runOpen = $event"
    />

    <RouterLink
      v-if="stack.data.value?.name"
      class="stack-service__back ak-small"
      :to="`/stacks/${encodeURIComponent(stackId)}`"
    >
      {{ t("stacks.service.backToStack", { name: stack.data.value?.name }) }}
    </RouterLink>
  </PageFrame>
</template>

<style scoped>
.stack-service__crumbs {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.stack-service__crumbs a {
  color: var(--accent);
  text-decoration: none;
}

.stack-service__crumbs a:hover {
  text-decoration: underline;
}

.stack-service__meta {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
  min-width: 0;
}

.stack-service__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.stack-service__image {
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.stack-service__back {
  color: var(--accent);
  text-decoration: none;
}

.stack-service__back:hover {
  text-decoration: underline;
}
</style>
