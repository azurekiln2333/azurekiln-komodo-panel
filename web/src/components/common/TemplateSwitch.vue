<script setup lang="ts">
/**
 * Toggle a resource's `template` flag.
 *
 * Template resources are hidden from the normal list queries and shown under
 * "Show Templates" — the flag is stored through `UpdateResourceMeta`, not the
 * resource config, so flipping it does not require saving the form. Disabled
 * without Write permission (it looked toggleable and silently did nothing in
 * the reference UI).
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useInvalidate, usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import Switch from "@/ui/Switch.vue";

const props = withDefaults(
  defineProps<{
    /** Resource type, e.g. "Stack". */
    type: string;
    id: string;
    /** Current `template` flag. */
    template?: boolean;
    /** Resource name, for the toast. */
    name?: string;
  }>(),
  { template: false },
);

const { t } = useI18n();

const invalidate = useInvalidate();
const saving = ref(false);

const permissions = usePermissions({ type: props.type as never, id: props.id });

const canWrite = computed(() => permissions.value.canWrite);

const write = useWrite("UpdateResourceMeta", {
  onSuccess: () => {
    invalidate([`List${props.type}s` as never, `Get${props.type}` as never]);
    void toast(t("template.updated", { name: props.name ?? props.id }), "success");
  },
});

function onChange(value: boolean) {
  if (saving.value) return;
  saving.value = true;
  write.mutate({
    target: { type: props.type as never, id: props.id },
    template: value,
  });
  saving.value = false;
}
</script>

<template>
  <Switch
    :model-value="template"
    :label="t('template.label')"
    :disabled="!canWrite"
    @update:model-value="onChange"
  />
</template>
