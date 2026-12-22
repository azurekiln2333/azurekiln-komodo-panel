<script setup lang="ts">
/**
 * Link to a docker resource of a Server (`/servers/:id/<kind>/:name`).
 *
 * The icon doubles as a liveness cue: a container is tinted by its state,
 * an image / network / volume is tinted red when nothing uses it. The
 * "used by" checks read the Server's container list, which is already
 * cached by the page that renders the table, so no extra request is made
 * when the list is loaded.
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { useRead } from "@/lib/hooks";
import { containerStateIntention } from "@/lib/color";
import { useI18n } from "@/i18n";
import { hexForIntention } from "./intention";
import type { DockerResourceType } from "./types";
import { DOCKER_ROUTE_SEGMENT } from "./types";

const props = withDefaults(
  defineProps<{
    type: DockerResourceType;
    serverId: string;
    name: string | undefined;
    /** Image id: containers reference the image by id, not name. */
    id?: string;
    dimmed?: boolean;
    /** Shown after the name (an "Unused" tag, a count, ...). */
    extra?: string;
  }>(),
  { dimmed: false },
);

const { t } = useI18n();

const displayName = computed(() => props.name ?? t("common.none"));

const to = computed(
  () =>
    `/servers/${props.serverId}/${DOCKER_ROUTE_SEGMENT[props.type]}/${encodeURIComponent(
      props.name ?? "",
    )}`,
);

/** The Server's containers — cached, shared by every link on the page. */
const containers = useRead(
  "ListContainers",
  () => ({ server: props.serverId }),
  { enabled: () => !!props.serverId },
).data;

const intention = computed(() => {
  if (!props.serverId || !props.name) return "None";
  const list = containers.value;
  switch (props.type) {
    case "Container": {
      const container = list?.find((item) => item.name === props.name);
      return containerStateIntention(container?.state, container?.health);
    }
    case "Network": {
      if (["none", "host", "bridge"].includes(props.name)) return "None";
      const unused =
        !!list && list.every((item) => !item.networks?.includes(props.name!));
      return unused ? "Critical" : "Good";
    }
    case "Image": {
      const unused =
        !!list && list.every((item) => item.image_id !== (props.id ?? props.name));
      return unused ? "Critical" : "Good";
    }
    case "Volume": {
      const unused =
        !!list && list.every((item) => !item.volumes?.includes(props.name!));
      return unused ? "Critical" : "Good";
    }
  }
});

const title = computed(() => `${props.type} - ${displayName.value}`);
</script>

<template>
  <RouterLink
    :to="to"
    class="docker-link"
    :class="{ dimmed }"
    :title="title"
  >
    <svg
      class="ak-icon docker-link-icon"
      :style="{ color: hexForIntention(intention) }"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <template v-if="type === 'Container'">
        <path d="M3 7h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
        <path d="M8 7V5h8v2M3 12h18" />
      </template>
      <template v-else-if="type === 'Image'">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9.5" r="1.5" />
        <path d="m21 15-4.5-4.5L7 20" />
      </template>
      <template v-else-if="type === 'Network'">
        <circle cx="12" cy="5" r="2.2" />
        <circle cx="5" cy="19" r="2.2" />
        <circle cx="19" cy="19" r="2.2" />
        <path d="M12 7.2V12m0 0-5.4 5M12 12l5.4 5" />
      </template>
      <template v-else>
        <path d="M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3Z" />
        <path d="M4 7v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7" />
        <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
      </template>
    </svg>
    <span class="docker-link-name" :title="displayName">{{ displayName }}</span>
    <span v-if="extra" class="docker-link-extra">{{ extra }}</span>
  </RouterLink>
</template>

<style scoped>
.docker-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  color: var(--text);
  text-decoration: none;
  border-radius: 6px;
}

.docker-link:hover .docker-link-name {
  text-decoration: underline;
}

.docker-link.dimmed {
  color: var(--muted);
}

.docker-link-icon {
  flex: 0 0 auto;
}

.docker-link-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 260px;
}

.docker-link-extra {
  flex: 0 0 auto;
  font-size: 11px;
  color: var(--muted);
}
</style>
