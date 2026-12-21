<template>
  <div class="repo-webhook">
    <!-- One row per listener path: pull / clone / build -->
    <CfgRow
      v-for="path in paths"
      :key="path"
      :label="pathLabel(path)"
      :description="t('resources.repo.webhook.urlHint')"
      wide
    >
      <div class="repo-webhook__url">
        <code class="repo-webhook__code">{{ urlFor(path) }}</code>
        <CopyButton :content="urlFor(path)" as-button size="sm" />
      </div>
    </CfgRow>

    <CfgRow
      :label="t('resources.repo.webhookBuilder')"
      :description="t('resources.repo.webhook.description', { integration: integrationLabel })"
    >
      <select
        class="ak-select repo-webhook__select"
        :value="integration"
        :disabled="disabled"
        :aria-label="t('resources.repo.webhookBuilder')"
        @change="
          emit(
            'update:integration',
            ($event.target as HTMLSelectElement).value as 'Github' | 'Gitlab',
          )
        "
      >
        <option value="Github">GitHub</option>
        <option value="Gitlab">GitLab</option>
      </select>
    </CfgRow>

    <CfgRow
      :label="t('resources.repo.webhookIdOrName')"
      :description="t('resources.repo.webhook.idOrNameHint')"
    >
      <select
        class="ak-select repo-webhook__select"
        :value="idOrName"
        :disabled="disabled"
        :aria-label="t('resources.repo.webhookIdOrName')"
        @change="
          emit(
            'update:idOrName',
            ($event.target as HTMLSelectElement).value as 'Id' | 'Name',
          )
        "
      >
        <option value="Id">{{ t("resources.repo.webhook.byId") }}</option>
        <option value="Name">{{ t("resources.repo.webhook.byName") }}</option>
      </select>
    </CfgRow>

    <CfgRow
      :label="t('resources.common.webhookEnabled')"
      :description="t('resources.repo.webhook.enabledHint')"
    >
      <CfgSwitch
        :model-value="enabled"
        :label="t('resources.common.webhookEnabled')"
        :disabled="disabled"
        @update:model-value="(v: boolean) => emit('update:enabled', v)"
      />
    </CfgRow>

    <CfgRow :label="t('resources.common.webhookSecret')">
      <CfgInput
        :model-value="secret"
        :disabled="disabled"
        :placeholder="t('resources.common.webhookSecret')"
        @update:model-value="(v: string) => emit('update:secret', v)"
      />
    </CfgRow>

    <CfgRow
      v-if="branchRequired"
      :label="t('resources.repo.branch')"
      :description="t('resources.repo.webhookBranchRequired')"
    >
      <CfgInput
        :model-value="branch"
        :disabled="disabled"
        :placeholder="t('resources.repo.branchPlaceholder')"
        @update:model-value="(v: string) => emit('update:branch', v)"
      />
    </CfgRow>
  </div>
</template>

<script setup lang="ts">
/**
 * Repo webhook editor.
 *
 * Repo listeners take a per-action path (`/listener/repo/<id>/<pull|clone|build>`),
 * which is what a Git provider is configured with: the shared
 * `components/common/WebhookSection.vue` covers the Action / Procedure
 * (`?id=` style) listener only, so this keeps the Repo variant in the Repo
 * folder next to the config that owns it.
 *
 * Ported from `komodo-main/ui/src/resources/repo/config/webhooks.tsx`. The URL
 * is built through `lib/webhook`'s `webhookPath`, which percent-encodes every
 * segment (a branch like `release/2.4` would otherwise add a path segment).
 */
import { computed } from "vue";
import { CopyButton } from "@/ui";
import CfgRow from "../build/CfgRow.vue";
import CfgInput from "../build/CfgInput.vue";
import CfgSwitch from "../build/CfgSwitch.vue";
import { useRepoText } from "./repo-text";
import { webhookPath, type WebhookIdOrName } from "@/lib/webhook";

const props = withDefaults(
  defineProps<{
    id: string;
    name?: string;
    /** "Github" / "Gitlab": the header the provider sends. */
    integration?: "Github" | "Gitlab";
    idOrName?: WebhookIdOrName;
    enabled?: boolean;
    secret?: string;
    branch?: string;
    disabled?: boolean;
    /** Which listener paths to show. Defaults to all three. */
    paths?: Array<"pull" | "clone" | "build">;
  }>(),
  {
    integration: "Github",
    idOrName: "Id",
    enabled: false,
    secret: "",
    branch: "",
    disabled: false,
    paths: () => ["pull", "clone", "build"],
  },
);

const emit = defineEmits<{
  (e: "update:integration", value: "Github" | "Gitlab"): void;
  (e: "update:idOrName", value: WebhookIdOrName): void;
  (e: "update:enabled", value: boolean): void;
  (e: "update:secret", value: string): void;
  (e: "update:branch", value: string): void;
}>();

const t = useRepoText();

const base = typeof window !== "undefined" ? window.location.origin : "";

const integrationLabel = computed(() =>
  props.integration === "Gitlab" ? "Gitlab" : "Github",
);

/** A branch must be configured for a branch-scoped listener to match. */
const branchRequired = computed(() => !props.branch || props.branch === "__ANY__");

function urlFor(path: "pull" | "clone" | "build") {
  const target = {
    idOrName: props.idOrName,
    id: props.id,
    name: props.name,
  };
  return `${base}/listener${webhookPath("repo", target, path)}`;
}

function pathLabel(path: "pull" | "clone" | "build") {
  return t(
    path === "pull"
      ? "resources.repo.webhookPull"
      : path === "clone"
        ? "resources.repo.webhookClone"
        : "resources.repo.webhookBuild",
  );
}
</script>

<style scoped>
.repo-webhook {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.repo-webhook__url {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.repo-webhook__code {
  flex: 1 1 auto;
  min-width: 0;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.repo-webhook__select {
  max-width: 220px;
}
</style>
