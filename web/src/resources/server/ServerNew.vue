<script setup lang="ts">
/**
 * "New Server" dialog.
 *
 * Mirrors `NewResource` for `type="Server"` in
 * `komodo-main/ui/src/resources/new.tsx`, narrowed to the fields Core's
 * `CreateServer` takes: a name, and an optional partial config (address,
 * region, …). Creating from a template goes through `CopyServer`, which
 * takes only the name — the template's config arrives with the copy, so the
 * dialog hides the config fields while a template is selected.
 *
 * `open` is controlled by the caller (the resources page header button and
 * the empty-state action both drive the same dialog).
 */
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { Copy } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { Button, FormField, Modal, SearchPicker, Switch } from "@/ui";
import { useRead, useWrite } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { toast } from "@/lib/toast";
import { copyServerNote } from "@/lib/server-identity";
import { tr } from "./labels";

const props = withDefaults(
  defineProps<{
    open: boolean;
    /** The Server to copy, when opened from a "Copy" action. */
    copyId?: string;
    /** Prefill, e.g. from the page's own context. */
    name?: string;
  }>(),
  { copyId: "", name: "" },
);

const emit = defineEmits<{
  (e: "update:open", value: boolean): void;
  (e: "created", id: string): void;
}>();

const { t } = useI18n();
const router = useRouter();

const name = ref(props.name);
const address = ref("");
const externalAddress = ref("");
const region = ref("");
const insecureTls = ref(true);
const templateId = ref(props.copyId);
const touched = ref(false);

/** Templates plus (for a copy) the fixed source, so the label resolves. */
const templates = useRead(
  "ListServers",
  () => ({
    query: { templates: Types.TemplatesQueryBehavior.Only },
    limit: 0,
  }),
).data;

const templateOptions = computed(() =>
  (templates.value ?? []).map((item) => ({
    value: item.id,
    label: item.name,
    sublabel: item.info.region || item.id,
  })),
);

/** A copy is always from one fixed source; otherwise templates are pickable. */
const copySource = computed(() => (props.copyId ? props.copyId : ""));

const note = computed(() => copyServerNote("Read"));

/** The config the dialog would send: only what the operator typed. */
const config = computed<Partial<Types.ServerConfig>>(() => {
  const value: Partial<Types.ServerConfig> = {};
  if (address.value.trim()) {
    value.address = address.value.trim();
    value.insecure_tls = insecureTls.value;
  }
  if (externalAddress.value.trim()) value.external_address = externalAddress.value.trim();
  if (region.value.trim()) value.region = region.value.trim();
  return value;
});

const blankName = computed(() => !name.value.trim());
const nameError = computed(() => (touched.value && blankName.value ? t("common.required") : undefined));

const { mutateAsync: create, isPending: creating } = useWrite("CreateServer");
const { mutateAsync: copy, isPending: copying } = useWrite("CopyServer");

const pending = computed(() => creating.value || copying.value);
const canSubmit = computed(() => !blankName.value && !pending.value);

const invalidAddress = computed(() => {
  const value = address.value.trim();
  if (!value) return false;
  // `host:port`, `ws(s)://host:port`, or an IPv6 literal in brackets.
  return !/^(wss?:\/\/)?(\[[0-9a-fA-F:]+\]|[a-zA-Z0-9._-]+)(:\d{1,5})?$/.test(value);
});

const addressError = computed(() =>
  touched.value && invalidAddress.value ? tr("docker.addressDescription") : undefined,
);

// A fresh dialog each time it opens: the last attempt's leftovers would
// otherwise be submitted as if the operator had typed them again.
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    name.value = props.name;
    address.value = "";
    externalAddress.value = "";
    region.value = "";
    insecureTls.value = true;
    templateId.value = props.copyId;
    touched.value = false;
  },
);

async function submit() {
  touched.value = true;
  if (!canSubmit.value || invalidAddress.value) return;

  try {
    const created = templateId.value
      ? await copy({ name: name.value.trim(), id: templateId.value })
      : await create({
          name: name.value.trim(),
          config: config.value,
        });
    const id = created?._id?.$oid;
    toast(t("common.created"), "success");
    emit("update:open", false);
    if (id) {
      emit("created", id);
      void router.push(`/servers/${id}`);
    }
  } catch {
    // `useWrite` already surfaced the error toast.
  }
}

function close() {
  emit("update:open", false);
}
</script>

<template>
  <Modal
    :open="open"
    :title="copySource ? t('common.create') : t('resources.new')"
    :subtitle="t('resources.server.description')"
    @update:open="emit('update:open', $event)"
  >
    <div class="new-server">
      <FormField
        v-slot="{ id: fieldId }"
        :label="t('common.name')"
        :error="nameError"
        required
      >
        <input
          :id="fieldId"
          v-model="name"
          class="ak-input"
          type="text"
          placeholder="server-name"
          autocomplete="off"
          spellcheck="false"
          autofocus
          @blur="touched = true"
          @keydown.enter.prevent="submit"
        />
      </FormField>

      <template v-if="!templateId">
        <FormField
          v-slot="{ id: fieldId }"
          :label="t('resources.server.host')"
          :hint="tr('docker.addressDescription')"
          :error="addressError"
        >
          <input
            :id="fieldId"
            v-model="address"
            class="ak-input is-ak-mono"
            type="text"
            placeholder="12.34.56.78:8120"
            autocomplete="off"
            spellcheck="false"
            @blur="touched = true"
          />
        </FormField>

        <FormField
          :label="tr('docker.insecureTls')"
          :hint="tr('docker.insecureTlsDescription')"
        >
          <Switch
            :model-value="insecureTls"
            :aria-label="tr('docker.insecureTls')"
            @update:model-value="insecureTls = $event"
          />
        </FormField>

        <FormField
          v-slot="{ id: fieldId }"
          :label="tr('docker.externalAddress')"
          :hint="tr('docker.externalAddressDescription')"
        >
          <input
            :id="fieldId"
            v-model="externalAddress"
            class="ak-input is-ak-mono"
            type="text"
            placeholder="my.server.int"
            autocomplete="off"
            spellcheck="false"
          />
        </FormField>

        <FormField v-slot="{ id: fieldId }" :label="t('resources.server.region')">
          <input
            :id="fieldId"
            v-model="region"
            class="ak-input"
            type="text"
            :placeholder="t('resources.server.region')"
            autocomplete="off"
          />
        </FormField>
      </template>

      <FormField
        :label="copySource ? t('common.copy') : t('resources.sectionTemplate')"
        :hint="note"
      >
        <SearchPicker
          :model-value="templateId"
          :options="templateOptions"
          :placeholder="t('common.selectPlaceholder')"
          :disabled="!!copySource"
          clearable
          @update:model-value="templateId = $event"
        />
      </FormField>

      <p v-if="copySource" class="ak-muted ak-small copy-note">
        <Copy :size="13" aria-hidden="true" />
        {{ t("resources.sectionTemplate") }}
      </p>
    </div>

    <template #footer>
      <Button :disabled="pending" @click="close">{{ t("common.cancel") }}</Button>
      <Button variant="primary" :disabled="!canSubmit" @click="submit">
        <template #icon-left>
          <svg
            v-if="pending"
            class="ak-icon ak-spin"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M21 12a9 9 0 1 1-6.2-8.56" />
          </svg>
        </template>
        {{ copySource ? t("common.copy") : t("common.create") }}
      </Button>
    </template>
  </Modal>
</template>

<style scoped>
.new-server {
  display: grid;
  gap: 14px;
}

.ak-mono {
  font-family: var(--mono);
}

.copy-note {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
}
</style>
