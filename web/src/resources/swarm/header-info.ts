/**
 * The Swarm header info views as typed `SwarmHeaderInfo` projections.
 *
 * Keeps `index.ts` declarative: each list type gets the right state text and
 * colour intention, matching `komodo-main/ui/src/resources/swarm/index.tsx`
 * (including the `In Use` / `Unused` state for configs and secrets).
 */
import { h, type Component } from "vue";
import type {
  SwarmConfigListItem,
  SwarmNodeListItem,
  SwarmSecretListItem,
  SwarmServiceListItem,
  SwarmStackListItem,
  SwarmTaskListItem,
} from "@/api/komodo-client/types";
import SwarmHeaderInfo from "@/components/swarm/SwarmHeaderInfo.vue";
import {
  swarmInUseIntention,
  swarmNodeStateIntention,
  swarmStateIntention,
  swarmTaskStateIntention,
} from "@/components/swarm/color";

export const SwarmNodesHeaderInfo: Component = (props: { id: string }) =>
  h(SwarmHeaderInfo, {
    swarmId: props.id,
    type: "Node",
    resourceId: (node: SwarmNodeListItem) => node.ID,
    resourceName: (node: SwarmNodeListItem) => node.Hostname,
    resourceState: (node: SwarmNodeListItem) => node.State,
    resourceStateIntent: (node: SwarmNodeListItem) => swarmNodeStateIntention(node.State),
  });

export const SwarmStacksHeaderInfo: Component = (props: { id: string }) =>
  h(SwarmHeaderInfo, {
    swarmId: props.id,
    type: "Stack",
    resourceId: (stack: SwarmStackListItem) => stack.Name,
    resourceName: (stack: SwarmStackListItem) => stack.Name,
    resourceState: (stack: SwarmStackListItem) => stack.State,
    resourceStateIntent: (stack: SwarmStackListItem) => swarmStateIntention(stack.State),
  });

export const SwarmServicesHeaderInfo: Component = (props: { id: string }) =>
  h(SwarmHeaderInfo, {
    swarmId: props.id,
    type: "Service",
    resourceId: (service: SwarmServiceListItem) => service.ID,
    resourceName: (service: SwarmServiceListItem) => service.Name,
    resourceState: (service: SwarmServiceListItem) => service.State,
    resourceStateIntent: (service: SwarmServiceListItem) => swarmStateIntention(service.State),
  });

export const SwarmTasksHeaderInfo: Component = (props: { id: string }) =>
  h(SwarmHeaderInfo, {
    swarmId: props.id,
    type: "Task",
    resourceId: (task: SwarmTaskListItem) => task.ID,
    resourceName: (task: SwarmTaskListItem) => task.ID,
    resourceState: (task: SwarmTaskListItem) => task.State,
    resourceStateIntent: (task: SwarmTaskListItem) =>
      swarmTaskStateIntention(task.State, task.DesiredState),
  });

export const SwarmConfigsHeaderInfo: Component = (props: { id: string }) =>
  h(SwarmHeaderInfo, {
    swarmId: props.id,
    type: "Config",
    resourceId: (config: SwarmConfigListItem) => config.Name,
    resourceName: (config: SwarmConfigListItem) => config.Name,
    resourceState: (config: SwarmConfigListItem) => (config.InUse ? "In Use" : "Unused"),
    resourceStateIntent: (config: SwarmConfigListItem) => swarmInUseIntention(config.InUse),
  });

export const SwarmSecretsHeaderInfo: Component = (props: { id: string }) =>
  h(SwarmHeaderInfo, {
    swarmId: props.id,
    type: "Secret",
    resourceId: (secret: SwarmSecretListItem) => secret.Name,
    resourceName: (secret: SwarmSecretListItem) => secret.Name,
    resourceState: (secret: SwarmSecretListItem) => (secret.InUse ? "In Use" : "Unused"),
    resourceStateIntent: (secret: SwarmSecretListItem) => swarmInUseIntention(secret.InUse),
  });
