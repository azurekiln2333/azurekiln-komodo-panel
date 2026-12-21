/**
 * `New Builder` dialog (`CreateBuilder`): pick the builder type first,
 * then name it. Core fills in the defaults of the chosen type, so the
 * create config is always `{ type, params: {} }` (as upstream).
 */
<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useInvalidate, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, FormField, Modal } from "@/ui";
import { Types } from "@/api/komodo-client";

const { t } = useI18n();
const open = ref(false);
const name = ref("");
const type = ref<Types.BuilderConfig["type"]>("Server");

const invalidate = useInvalidate();
const { mutateAsync, isPending } = useWrite("CreateBuilder", {
  onSuccess: () => {
    invalidate(["ListBuilders"], ["GetBuildersSummary"]);
    toast(t("Builder created."), "success");
    open.value = false;
    name.value = "";
  },
});

const types = computed(() => ["Server", "Url", "Aws"] as Types.BuilderConfig["type"][]);

async function create() {
  if (!name.value.trim()) return;
  await mutateAsync({ name: name.value.trim(), config: { type: type.value, params: {} } } as any);
}
</script>

<template>
  <Button @click="open = true">{{ t("New Builder") }}</Button>
  <Modal v-model:open="open" :title="t('New Builder')" size="sm">
    <FormField :label="t('Builder Type')">
      <select v-model="type" class="ak-select">
        <option v-for="option in types" :key="option" :value="option">{{ option }}</option>
      </select>
    </FormField>
    <FormField :label="t('Name')" html-for="builder-new-name">
      <input
        id="builder-new-name"
        v-model="name"
        class="ak-input"
        type="text"
        autocomplete="off"
        :placeholder="t('Input name')"
        @keydown.enter="create"
      />
    </FormField>
    <template #footer>
      <Button variant="default" @click="open = false">{{ t("Cancel") }}</Button>
      <Button :loading="isPending" :disabled="!name.trim()" @click="create">
        {{ t("Create") }}
      </Button>
    </template>
  </Modal>
</template>

