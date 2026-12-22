<template>
  <Button @click="open = true">
    {{ t("resources.action.one") }} — {{ t("resources.common.add") }}
  </Button>

  <Modal v-model:open="open" :title="t('resources.action.one')" narrow>
    <div class="action-new ak-stack">
      <label class="ak-label" for="action-new-name">
        {{ t("resources.common.name") }}
      </label>
      <input
        id="action-new-name"
        v-model="name"
        class="ak-input"
        type="text"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('resources.action.one')"
        @keydown.enter.prevent="create"
      />
      <p v-if="error" class="ak-text-danger ak-small">{{ error }}</p>
    </div>

    <template #footer>
      <Button variant="ghost" @click="open = false">
        {{ t("resources.common.cancel") }}
      </Button>
      <Button :disabled="!name.trim() || creating" @click="create">
        {{ t("resources.common.add") }}
      </Button>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { useInvalidate, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, Modal } from "@/ui";
import { useRouter } from "vue-router";
import { useResourceT } from "./resource-kit";

/**
 * `New Action` dialog: creates with `CreateAction` and opens the new
 * Action's page so its script can be written straight away.
 */
const t = useResourceT();
const open = ref(false);
const name = ref("");
const error = ref("");
const router = useRouter();
const invalidate = useInvalidate();

const { mutateAsync: createAction, isPending: creating } = useWrite(
  "CreateAction",
  {
    onSuccess: () => {
      toast(t("resources.common.saved"), "success");
      invalidate(["ListActions"], ["GetActionsSummary"]);
      open.value = false;
      name.value = "";
    },
  },
);

async function create() {
  const trimmed = name.value.trim();
  if (!trimmed) {
    error.value = t("resources.common.name");
    return;
  }
  error.value = "";
  try {
    const created = await createAction({ name: trimmed, config: {} });
    const id = created?._id?.$oid ?? trimmed;
    void router.push("/actions/" + encodeURIComponent(id));
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}
</script>

<style scoped>
.action-new {
  min-width: 0;
}
</style>
