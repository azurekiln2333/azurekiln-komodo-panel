<script setup lang="ts">
/**
 * The post-quantum (ML-DSA-65) enrollment state of one signing key.
 *
 * A signing key is enrolled once Core keeps the fingerprint of the
 * ML-DSA-65 key derived from it: from then on the key has to sign every
 * request with both keys, so whoever finds the Ed25519 private key from
 * its public key (a quantum computer) still can't sign for it. Until
 * then Core accepts the Ed25519 signature alone.
 */
import { computed } from "vue";
import { Copy, ShieldCheck, ShieldAlert } from "lucide-vue-next";
import { CopyButton, Pill } from "@/ui";
import { useI18n } from "@/i18n";

const { t } = useI18n();

const props = withDefaults(
  defineProps<{
    /** The fingerprint Core keeps, `null` / absent when not enrolled. */
    fingerprint?: string | null;
    /** Show the "copy fingerprint" button next to the badge. */
    copyable?: boolean;
    /** `sm` for table cells, `md` elsewhere. */
    size?: "sm" | "md";
  }>(),
  { fingerprint: null, copyable: true, size: "sm" },
);

const enrolled = computed(() => !!props.fingerprint);
const label = computed(() =>
  enrolled.value
    ? t("credentials.postQuantumEnrolled")
    : t("credentials.postQuantumNotEnrolled"),
);
const hint = computed(() =>
  enrolled.value
    ? t("credentials.postQuantumEnrolledHint")
    : t("credentials.postQuantumNotEnrolledHint"),
);
</script>

<template>
  <span class="pq-status" :class="{ 'pq-status--enrolled': enrolled }">
    <Pill
      :intent="enrolled ? 'good' : 'none'"
      :size="size"
      :title="hint"
      :aria-label="`${t('credentials.postQuantumStatus')}: ${label}`"
    >
      <ShieldCheck v-if="enrolled" :size="12" aria-hidden="true" />
      <ShieldAlert v-else :size="12" aria-hidden="true" />
      <span>{{ label }}</span>
    </Pill>

    <CopyButton
      v-if="copyable && enrolled"
      :content="props.fingerprint ?? ''"
      :label="t('credentials.postQuantumFingerprint')"
      :title="t('credentials.postQuantumFingerprintDescription')"
      size="sm"
      variant="ghost"
    >
      <Copy :size="12" />
    </CopyButton>
  </span>
</template>

<style scoped>
.pq-status {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.pq-status--enrolled {
  color: var(--ok);
}
</style>
