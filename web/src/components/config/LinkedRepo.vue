<script setup lang="ts">
/**
 * "Attach an existing Repo resource" picker for Builds and Deployments.
 *
 * Picking a linked Repo resets the inline git fields to their defaults (the
 * linked resource now owns `git_provider`, `repo`, `branch`, ...), so the two
 * sources can never disagree. Clearing the picker restores the inline form.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import ConfigItem from "@/ui/ConfigItem.vue";
import SearchPicker from "@/ui/SearchPicker.vue";

withDefaults(
  defineProps<{
    /** Currently linked Repo resource id. */
    linkedRepo?: string;
    /** Whether a Repo is already attached (drives the description copy). */
    repoLinked?: boolean;
    disabled?: boolean;
  }>(),
  { disabled: false, repoLinked: false },
);

const emit = defineEmits<{
  (
    e: "update",
    value: {
      linked_repo: string;
      git_provider: string;
      git_account: string;
      git_https: boolean;
      repo: string;
      branch: string;
      commit: string;
    },
  ): void;
}>();

const { t } = useI18n();

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

const reposQuery = useRead("ListRepos", { query: {} } as never, {
  enabled: true,
}) as unknown as { data?: unknown };

const options = computed(() => {
  const rows = unwrap<Array<{ id?: string; name?: string }>>(reposQuery.data) ?? [];
  return rows
    .map((row) => ({
      value: row.id ?? row.name ?? "",
      label: row.name ?? row.id ?? "",
    }))
    .filter((option) => option.value);
});

function onSelect(id: string) {
  emit("update", {
    linked_repo: id,
    // Reset the inline fields: the linked Repo owns them now.
    git_provider: "github.com",
    git_account: "",
    git_https: true,
    repo: id ? "" : "namespace/repo",
    branch: "main",
    commit: "",
  });
}
</script>

<template>
  <ConfigItem
    :label="linkedRepo ? t('linkedRepo.attached') : t('linkedRepo.select')"
    :description="
      repoLinked ? t('linkedRepo.descriptionLinked') : t('linkedRepo.description')
    "
  >
    <SearchPicker
      :options="options"
      :model-value="linkedRepo"
      :placeholder="t('linkedRepo.placeholder')"
      clearable
      :disabled="disabled"
      @update:model-value="onSelect"
    />
  </ConfigItem>
</template>
