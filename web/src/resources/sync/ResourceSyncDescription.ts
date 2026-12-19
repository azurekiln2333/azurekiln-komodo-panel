import { defineComponent, h } from "vue";
import { useI18n } from "@/i18n";
import ResourceSyncSummary from "./ResourceSyncSummary.vue";

/** Short blurb for the Resource Sync list page. */
const ResourceSyncDescription = defineComponent({
  name: "ResourceSyncDescription",
  setup() {
    const { t } = useI18n();
    return () => h("p", { class: "resource-description" }, t("Declare resources in TOML files."));
  },
});

export default ResourceSyncDescription;
export { ResourceSyncSummary };
