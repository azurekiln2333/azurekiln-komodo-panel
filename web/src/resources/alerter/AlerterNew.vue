/** `New Alerter` dialog (`CreateAlerter`). */
<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "@/i18n";
import { useInvalidate, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, FormField, Modal } from "@/ui";

const { t } = useI18n();
const open = ref(false);
const name = ref("");
const invalidate = useInvalidate();
const { mutateAsync, isPending } = useWrite("CreateAlerter", {
  onSuccess: () => {
    invalidate(["ListAlerters"], ["GetAlertersSummary"]);
    toast(t("Alerter created."), "success");
    open.value = false;
    name.value = "";
  },
});

async function create() {
  if (!name.value.trim()) return;
  await mutateAsync({ name: name.value.trim(), config: {} } as any);
}
</script>

<template>
  <Button @click="open = true">{{ t("New Alerter") }}</Button>
  <Modal v-model:open="open" :title="t('New Alerter')" size="sm">
    <FormField :label="t('Name')" html-for="alerter-new-name">
      <input
        id="alerter-new-name"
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

