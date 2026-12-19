<script setup lang="ts">
/**
 * Server icon, tinted by its state and version mismatch.
 */
import { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { serverVersionMismatch } from "@/lib/server-version";
import { hexForIntention } from "@/components/docker/intention";
import { useServer } from "./hooks";

const props = withDefaults(
  defineProps<{
    id?: string;
    size?: string | number;
    noColor?: boolean;
  }>(),
  { size: 16, noColor: false },
);

const coreVersion = useRead("GetVersion", {}).data;
const server = useServer(() => props.id);

const intention = () => {
  const state = server.value?.info.state;
  if (props.noColor || !state) return "None" as const;
  if (state === Types.ServerState.Ok) {
    return serverVersionMismatch(
      coreVersion.value?.version,
      server.value?.info.version,
    )
      ? "Critical"
      : "Good";
  }
  if (state === Types.ServerState.Disabled) return "Neutral";
  return "Critical";
};
</script>

<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    :style="{ color: hexForIntention(intention()), flex: '0 0 auto' }"
    aria-hidden="true"
  >
    <rect x="3" y="4" width="18" height="7" rx="2" />
    <rect x="3" y="13" width="18" height="7" rx="2" />
    <path d="M7 7.5h.01M7 16.5h.01M11 7.5h6M11 16.5h6" />
  </svg>
</template>
