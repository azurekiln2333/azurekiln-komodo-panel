import { defineComponent, h } from "vue";
import { useI18n } from "@/i18n";

/** Short blurb for the Builder list page. */
const BuilderDescription = defineComponent({
  name: "BuilderDescription",
  setup() {
    const { t } = useI18n();
    return () =>
      h("p", { class: "resource-description" }, t("Build on your servers, or single-use AWS instances."));
  },
});

export default BuilderDescription;
