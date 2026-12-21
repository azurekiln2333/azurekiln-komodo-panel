<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as NewResourceModal } from "./NewResourceModal.vue";
</script>

<script setup lang="ts">
/**
 * Create a resource, optionally copying one already there (a template, or a
 * "copy this" action from a resource page).
 *
 * Ported from `komodo-main/ui/src/resources/new.tsx`:
 *  - `Copy<Type>` takes only a name, so a copy of a template keeps the
 *    template's config; `copyConfig` re-applies the page's context (its
 *    server, its build) through `Update<Type>` when the copy lacks it;
 *  - the template selector only shows when the type has templates.
 */
import { computed, ref, watch, type Ref } from "vue";
import { useRouter } from "vue-router";
import { Copy, Plus } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import type { UsableResource } from "@/lib/targets";
import { usableResourcePath } from "@/lib/targets";
import { useRead, useWrite } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { Button, Modal } from "@/ui";
import ResourceSelector from "./ResourceSelector.vue";

const props = withDefaults(
  defineProps<{
    type: UsableResource;
    /** The config a brand-new resource gets (its page's context). */
    config?: () => Record<string, unknown>;
    /** The config a *copy* keeps from its page's context (see above). */
    copyConfig?: () => Record<string, unknown>;
    /** Copy this resource instead of creating an empty one. */
    copyId?: string;
    /** The human name of the type, when it is not the enum member. */
    readableType?: string;
    /** Initial name. */
    name?: string;
    /** Show the template picker (default on). */
    showTemplateSelector?: boolean;
  }>(),
  { copyId: "", name: "", showTemplateSelector: true },
);

const emit = defineEmits<{ (e: "created", id: string): void }>();

const { t } = useI18n();
const router = useRouter();

const open = ref(false);
const templateId = ref(props.copyId);
const name = ref(props.name);

const readableType = computed(
  () => props.readableType ?? t(`resources.types.${props.type}`),
);

const placeholder = computed(() =>
  props.type === "ResourceSync"
    ? "resource-sync-name"
    : `${props.type.toLowerCase()}-name`,
);

/** Whether the type has any template, so the picker is worth showing. */
const templateCount = useRead(
  `List${props.type}s` as never,
  { query: { templates: Types.TemplatesQueryBehavior.Only } } as never,
  { enabled: () => props.showTemplateSelector && !props.copyId },
) as unknown as { data: { value?: unknown[] } };

const showTemplates = computed(
  () => !!props.copyId || (props.showTemplateSelector && !!templateCount.data.value?.length),
);

const { mutateAsync: create, isPending: createPending } = useWrite(
  `Create${props.type}` as never,
) as unknown as {
  mutateAsync: (params: Record<string, unknown>) => Promise<{ _id?: { $oid: string } }>;
  isPending: Ref<boolean>;
};

const { mutateAsync: copy, isPending: copyPending } = useWrite(
  `Copy${props.type}` as never,
) as unknown as {
  mutateAsync: (params: Record<string, unknown>) => Promise<{
    _id?: { $oid: string };
    config?: Record<string, unknown>;
  }>;
  isPending: Ref<boolean>;
};

const { mutateAsync: update, isPending: updatePending } = useWrite(
  `Update${props.type}` as never,
) as unknown as {
  mutateAsync: (params: Record<string, unknown>) => Promise<unknown>;
  isPending: Ref<boolean>;
};

const saving = computed(
  () => createPending.value || copyPending.value || updatePending.value,
);

watch(open, (isOpen) => {
  if (isOpen) {
    templateId.value = props.copyId;
    name.value = props.name;
  }
});

const canSubmit = computed(() => name.value.trim().length > 0);

async function submit() {
  if (!canSubmit.value) return;
  const trimmed = name.value.trim();

  let resourceId: string | undefined;
  if (templateId.value) {
    const result = await copy({ name: trimmed, id: templateId.value });
    resourceId = result._id?.$oid;
    const context = missingConfig(result.config, props.copyConfig?.());
    // A copy exists either way: a failed context update is not fatal.
    if (resourceId && context) {
      await update({ id: resourceId, config: context }).catch(() => {});
    }
  } else {
    const result = await create({
      name: trimmed,
      config: props.config?.() ?? {},
    });
    resourceId = result._id?.$oid;
  }

  open.value = false;
  if (resourceId) {
    emit("created", resourceId);
    void router.push(`/${usableResourcePath(props.type)}/${resourceId}`);
  }
}

/**
 * The fields of `context` which `config` doesn't have yet. Objects match in
 * part, eg. a Deployment's image of the same build keeps the template's
 * version.
 */
function missingConfig(
  config: unknown,
  context: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (!context) return undefined;
  const source = config as Record<string, unknown> | undefined;
  const missing = Object.entries(context).filter(
    ([key, value]) =>
      value !== undefined && !hasValues(source?.[key], value),
  );
  return missing.length ? Object.fromEntries(missing) : undefined;
}

function hasValues(value: unknown, wanted: unknown): boolean {
  if (wanted && typeof wanted === "object" && !Array.isArray(wanted)) {
    return (
      !!value &&
      typeof value === "object" &&
      Object.entries(wanted).every(([key, inner]) =>
        hasValues((value as Record<string, unknown>)[key], inner),
      )
    );
  }
  return JSON.stringify(value) === JSON.stringify(wanted);
}
</script>

<template>
  <span class="new-resource">
    <Button variant="primary" size="sm" @click="open = true">
      <Copy v-if="copyId" :size="14" />
      <Plus v-else :size="14" />
      {{
        copyId
          ? t("common.copy")
          : t("resources.new", { type: readableType })
      }}
    </Button>

    <Modal
      :open="open"
      :title="
        copyId
          ? t('common.copy')
          : t('resources.create', { type: readableType })
      "
      @update:open="open = $event"
    >
      <label class="ak-field">
        <span class="ak-hint">{{ t("common.name") }}</span>
        <input
          v-model="name"
          class="ak-input"
          type="text"
          :placeholder="placeholder"
          autocomplete="off"
          spellcheck="false"
          autofocus
          @keydown.enter.prevent="submit"
        />
      </label>

      <div v-if="showTemplates" class="new-resource-template">        <ResourceSelector
          :type="type"
          :selected="templateId"
          :templates="
            copyId
              ? Types.TemplatesQueryBehavior.Include
              : Types.TemplatesQueryBehavior.Only
          "
          :placeholder="t('resources.sectionTemplate')"
          :disabled="!!copyId"
          :label="copyId ? t('common.copy') : t('resources.sectionTemplate')"
          @update:selected="templateId = $event"
        />
      </div>

      <!-- Extra inputs of a page-specific wrapper (eg. the deploy target). -->
      <slot v-if="!templateId" name="extra" />

      <template #footer>
        <Button variant="ghost" @click="open = false">
          {{ t("common.cancel") }}
        </Button>
        <Button
          variant="primary"
          :disabled="!canSubmit || saving"
          @click="submit"
        >
          {{ saving ? t("common.saving") : t("common.save") }}
        </Button>
      </template>
    </Modal>
  </span>
</template>

<style scoped>
.new-resource {
  display: inline-flex;
}

.new-resource-template {
  margin-top: 10px;
}
</style>
