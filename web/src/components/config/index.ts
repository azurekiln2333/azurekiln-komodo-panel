/**
 * Config widget barrel.
 *
 * Every piece of a resource config that is shared by more than one config
 * (provider/account pickers, deploy target, image registry, links, schedule,
 * secret references) lives here. Config pages import from this barrel rather
 * than reaching into individual files, so moving a widget is one edit.
 */

// Provider / credential pickers
export { default as ProviderSelector } from "./ProviderSelector.vue";
export { default as AccountSelector } from "./AccountSelector.vue";
export { default as OrganizationSelector } from "./OrganizationSelector.vue";

// Deploy target
export { default as DeployTarget } from "./DeployTarget.vue";
export { default as ServerIds } from "./ServerIds.vue";

// Builder config
export { default as ImageRegistryConfig } from "./ImageRegistryConfig.vue";
export { default as LinkedRepo } from "./LinkedRepo.vue";

// Resource config fields
export { default as LinksEditor } from "./LinksEditor.vue";
export { default as RunGroups } from "./RunGroups.vue";
export { default as SystemCommand } from "./SystemCommand.vue";
export { default as AddExtraArg } from "./AddExtraArg.vue";

// Secret references
export { default as SecretSelector } from "./SecretSelector.vue";
export { default as SecretsSearch } from "./SecretsSearch.vue";

// Types shared with config pages
export type { ImageRegistryConfigValue } from "./ImageRegistryConfig.vue";
export type { SystemCommandValue } from "./SystemCommand.vue";
export type { ScheduleConfig, ScheduleFormat, WebhookConfig } from "./RunGroups.vue";
