/**
 * The local shapes this folder's config components pass around: the panel
 * owns the Vuetify-free equivalents of the official `ConfigItem` field
 * renderer, so the `Target` cell of a stage reads them.
 */
import type { Types } from "@/api/komodo-client";

/** The params object of one `EnabledExecution`, by execution type. */
export type ExecutionParams = Types.Execution["params"];

/** A single execution's params, edited by one row of the stage table. */
export interface ExecutionEditorProps {
  type: Types.Execution["type"];
  params: Record<string, unknown> | undefined;
  setParams: (params: Record<string, unknown>) => void;
  disabled: boolean;
}
