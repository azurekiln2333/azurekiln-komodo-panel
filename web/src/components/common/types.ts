/**
 * Local structural types for the shared common widgets.
 *
 * These mirror the shapes Komodo's generated `Types` module exposes for the
 * fields the widgets edit (`MaintenanceWindow`, `NetworkRule`). They are
 * declared here so the common widgets stay usable and type-safe before the
 * vendored client's exact optional-nullability quirks are reconciled, and so a
 * page can pass its own draft object straight in without a cast.
 */

/** One maintenance window: alerts are muted at `hour:minute` on `days`. */
export interface MaintenanceWindow {
  name: string;
  /** 0 = Sunday .. 6 = Saturday. */
  days: number[];
  hour: number;
  minute: number;
}

/** One allowed source/destination rule on a Core port. */
export interface NetworkRule {
  enabled: boolean;
  /** One of "Http", "Https", "Tcp", "Udp". */
  service: string;
  /** CIDR, CIDR range, or empty for "any". */
  cidr: string;
}
