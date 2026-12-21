<script setup lang="ts">
/**
 * IANA timezone picker for schedule expressions.
 *
 * Lists every `Types.IanaTimezone` with its *current* UTC offset (DST
 * included), and offers "Default (Core TZ)" as the empty string — which is how
 * Core distinguishes "inherit" from an explicit zone. The offset is computed
 * once per mount from the browser's own tz database.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";

withDefaults(
  defineProps<{
    timezone: string;
    disabled?: boolean;
    id?: string;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  (e: "update:timezone", value: string): void;
}>();

const { t } = useI18n();

interface CoreInfo {
  timezone?: string;
}

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

const coreInfoQuery = useRead("GetCoreInfo", {}) as unknown as { data?: unknown };
const coreTimezone = computed(
  () => unwrap<CoreInfo>(coreInfoQuery.data)?.timezone ?? "UTC",
);

/** Every timezone Komodo accepts, in enum order. */
const ZONES = [
  "UTC",
  "Africa/Cairo",
  "Africa/Johannesburg",
  "Africa/Nairobi",
  "America/Anchorage",
  "America/Argentina/Buenos_Aires",
  "America/Bogota",
  "America/Chicago",
  "America/Denver",
  "America/Halifax",
  "America/Havana",
  "America/Lima",
  "America/Los_Angeles",
  "America/Mexico_City",
  "America/New_York",
  "America/Phoenix",
  "America/Santiago",
  "America/Sao_Paulo",
  "America/St_Johns",
  "America/Toronto",
  "America/Vancouver",
  "Asia/Bangkok",
  "Asia/Colombo",
  "Asia/Dhaka",
  "Asia/Dubai",
  "Asia/Hong_Kong",
  "Asia/Jakarta",
  "Asia/Kabul",
  "Asia/Karachi",
  "Asia/Kathmandu",
  "Asia/Kolkata",
  "Asia/Kuala_Lumpur",
  "Asia/Manila",
  "Asia/Riyadh",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Asia/Taipei",
  "Asia/Tehran",
  "Asia/Tokyo",
  "Asia/Yangon",
  "Atlantic/Azores",
  "Atlantic/Reykjavik",
  "Atlantic/Stanley",
  "Australia/Adelaide",
  "Australia/Brisbane",
  "Australia/Darwin",
  "Australia/Melbourne",
  "Australia/Perth",
  "Australia/Sydney",
  "Europe/Amsterdam",
  "Europe/Athens",
  "Europe/Berlin",
  "Europe/Brussels",
  "Europe/Bucharest",
  "Europe/Dublin",
  "Europe/Helsinki",
  "Europe/Istanbul",
  "Europe/Lisbon",
  "Europe/London",
  "Europe/Madrid",
  "Europe/Moscow",
  "Europe/Oslo",
  "Europe/Paris",
  "Europe/Prague",
  "Europe/Rome",
  "Europe/Stockholm",
  "Europe/Vienna",
  "Europe/Warsaw",
  "Europe/Zurich",
  "Pacific/Auckland",
  "Pacific/Fiji",
  "Pacific/Honolulu",
  "Pacific/Midway",
  "Pacific/Pago_Pago",
  "Pacific/Port_Moresby",
  "Pacific/Tongatapu",
] as const;

/** UTC offset for a zone right now, e.g. "UTC+8". */
function utcOffsetLabel(zone: string): string {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      timeZoneName: "shortOffset",
    });
    const part = formatter
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName");
    return part?.value ?? "";
  } catch {
    // Slim Alpine ICU may lack some zones; fall back to the bare name.
    return "";
  }
}

const options = computed(() =>
  ZONES.map((zone) => {
    const offset = utcOffsetLabel(zone);
    return { value: zone, label: offset ? `${zone} (${offset})` : zone };
  }),
);

function onChange(event: Event) {
  emit("update:timezone", (event.target as HTMLSelectElement).value);
}
</script>

<template>
  <select
    :id="id"
    class="ak-select timezone-select"
    :value="timezone"
    :disabled="disabled"
    :aria-label="t('timezone.label')"
    @change="onChange"
  >
    <option value="">
      {{ t("timezone.defaultCore", { zone: coreTimezone }) }}
    </option>
    <option v-for="option in options" :key="option.value" :value="option.value">
      {{ option.label }}
    </option>
  </select>
</template>

<style scoped>
.timezone-select {
  max-width: 420px;
}
</style>
