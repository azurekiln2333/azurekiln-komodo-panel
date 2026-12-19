import { defineComponent, h } from "vue";
import { useI18n } from "@/i18n";

/** Short blurb for the Alerter list page. */
const AlerterDescription = defineComponent({
  name: "AlerterDescription",
  setup() {
    const { t } = useI18n();
    return () => h("p", { class: "resource-description" }, t("Route alerts to various endpoints."));
  },
});

export default AlerterDescription;
