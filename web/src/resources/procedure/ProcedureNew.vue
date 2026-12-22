<template>
  <Button @click="open = true">
    {{ t("resources.procedure.one") }} — {{ t("resources.common.add") }}
  </Button>

  <Modal v-model:open="open" :title="`${t('resources.procedure.one')}`" narrow>
    <div class="procedure-new ak-stack">
      <label class="ak-label" for="procedure-new-name">
        {{ t("resources.common.name") }}
      </label>
      <input
        id="procedure-new-name"
        v-model="name"
        class="ak-input"
        type="text"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('resources.procedure.one')"
        @keydown.enter.prevent="create"
      />

      <label class="ak-label" for="procedure-new-template">
        {{ t("resources.procedure.one") }}
      </label>
      <select
        id="procedure-new-template"
        v-model="templateId"
        class="ak-select"
        :disabled="creating"
      >
        <option value="">{{ t("resources.common.none") }}</option>
        <option v-for="tpl in templates" :key="tpl.id" :value="tpl.id">
          {{ tpl.name }}
        </option>
      </select>
      <p class="ak-hint">
        {{ t("resources.common.description") }}
      </p>
      <p v-if="error" class="ak-text-danger ak-small">{{ error }}</p>
    </div>

    <template #footer>
      <Button variant="secondary" @click="open = false">
        {{ t("resources.common.cancel") }}
      </Button>
      <Button :disabled="!name.trim() || creating" @click="create">
        {{ t("resources.common.add") }}
      </Button>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { Types } from "@/api/komodo-client";
import { useExecute, useInvalidate, useRead, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, Modal } from "@/ui";
import { useResourceT } from "./resource-kit";
import { useRouter } from "vue-router";

/**
 * `New Procedure` dialog: creates with `CreateProcedure`, or copies an
 * existing template with `CopyProcedure`.
 */
const t = useResourceT();
const open = ref(false);
const name = ref("");
const templateId = ref("");
const error = ref("");
const router = useRouter();
const invalidate = useInvalidate();

const templatesQuery = useRead("ListProcedures", {
  query: { templates: Types.TemplatesQueryBehavior.Only },
});
const templates = computed(
  () => templatesQuery.data.value ?? [],
);

const { mutateAsync: createProcedure, isPending: creating } = useWrite(
  "CreateProcedure",
  {
    onSuccess: () => {
      toast(t("resources.common.saved"), "success");
      invalidate(["ListProcedures"], ["GetProceduresSummary"]);
      open.value = false;
      name.value = "";
      templateId.value = "";
    },
  },
);
const { mutateAsync: copyProcedure } = useWrite("CopyProcedure");

// `useExecute` is imported so the type union of the RPCs stays in one
// place for these pages; creation itself is a write.
void useExecute;

async function create() {
  const trimmed = name.value.trim();
  if (!trimmed) {
    error.value = t("resources.common.name");
    return;
  }
  error.value = "";
  try {
    if (templateId.value) {
      await copyProcedure({ name: trimmed, id: templateId.value });
    } else {
      await createProcedure({ name: trimmed, config: {} });
    }
    void router.push("/procedures/" + encodeURIComponent(trimmed));
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}
</script>

<style scoped>
.procedure-new {
  min-width: 0;
}
</style>
