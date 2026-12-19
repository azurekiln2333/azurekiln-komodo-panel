/**
 * AzureKiln UI kit barrel.
 *
 * Everything here is domain-free: no Komodo types, no API calls, no i18n
 * namespace coupling beyond the shared `common.*` keys. Pages import from
 * `@/ui`.
 */

// Actions and framing
export { default as Button } from "./Button.vue";
export { default as IconBtn } from "./IconBtn.vue";
/** Alias kept for call sites that spell the button out. */
export { default as IconButton } from "./IconBtn.vue";
export { default as DropdownMenu } from "./DropdownMenu.vue";
export { default as CopyButton } from "./CopyButton.vue";
export { default as CopyText } from "./CopyText.vue";
export { default as RevealOnce } from "./RevealOnce.vue";

// Dialogs
export { default as Modal } from "./Modal.vue";
export { default as ConfirmModal } from "./ConfirmModal.vue";

// Structure
export { default as Panel } from "./Panel.vue";
export { default as Card } from "./Card.vue";
export { default as InfoCard } from "./InfoCard.vue";
export { default as SectionCard } from "./SectionCard.vue";
export { default as PageFrame } from "./PageFrame.vue";
export { default as EntityPage } from "./EntityPage.vue";
export { default as EntityHeader } from "./EntityHeader.vue";
export { default as Breadcrumbs } from "./Breadcrumbs.vue";
export { default as PageGuard } from "./PageGuard.vue";
export { default as EmptyState } from "./EmptyState.vue";

// Data display
export { default as DataTable } from "./DataTable.vue";
export { default as ListPagination } from "./ListPagination.vue";
export { default as Tabs } from "./Tabs.vue";
export { default as StatusBadge } from "./StatusBadge.vue";
export { default as Pill } from "./Pill.vue";
export { default as StatBar } from "./StatBar.vue";
export { default as ToastStack } from "./ToastStack.vue";

// Charts
export { default as PieDonutChart } from "./PieDonutChart.vue";
export { default as LineChart } from "./LineChart.vue";

// Forms
export { default as FormField } from "./FormField.vue";
export { default as Switch } from "./Switch.vue";
export { default as Segmented } from "./Segmented.vue";
export { default as SearchInput } from "./SearchInput.vue";
export { default as InputList } from "./InputList.vue";
export { default as CidrWhitelistInput } from "./CidrWhitelistInput.vue";
export { default as SearchPicker } from "./SearchPicker.vue";

// Config
export { default as ConfigLayout } from "./ConfigLayout.vue";
export { default as ConfigSection } from "./ConfigSection.vue";
export { default as ConfigItem } from "./ConfigItem.vue";

// Domain-free helpers re-exported through the kit so pages import from one place
export { default as TagsSelector } from "@/components/common/TagsSelector.vue";
export { default as ExpirySelect } from "@/components/common/ExpirySelect.vue";

// Editors
export { default as CodeEditor } from "./CodeEditor.vue";
export { default as DiffEditor } from "./DiffEditor.vue";

// Types
export type { DataTableColumn, DataTableSort } from "./DataTable.vue";
/** Alias of `DataTableSort` used by tables that own their sort state. */
export type { DataTableSort as SortState } from "./DataTable.vue";
export type { TabItem } from "./Tabs.vue";
export type { DonutItem, DonutProps } from "./PieDonutChart.vue";
export type { LineChartSeries, LineChartProps } from "./LineChart.vue";
export type { PickerOption } from "./SearchPicker.vue";
export type { SegmentedOption } from "./Segmented.vue";
export type { StatusTone } from "./StatusBadge.vue";
export type { Crumb } from "./Breadcrumbs.vue";
export type { DropdownItem } from "./DropdownMenu.vue";
