/**
 * Vendored, self-contained Komodo Core TS client.
 *
 * `types.ts`, `responses.ts`, `terminal.ts` and `lib.ts` are copied
 * verbatim from `komodo-main/client/core/ts/src/` so the panel has zero
 * dependency on a published client package (and zero changes to Core).
 */

export {
  KomodoClient,
  KOMODO_EXIT_CODE,
  DEFAULT_POLL_TIMEOUT_MS,
  MoghAuth,
  Types,
  generateSigningKey,
  hybridPublicKey,
  postQuantumSignaturesSupported,
  signingKeys,
} from "./lib.js";

export { CancelToken } from "./lib.js";

export type {
  PollOptions,
  UpdateSubscriptionEnd,
  InitOptions,
  ClientState,
} from "./lib.js";

export type {
  ReadResponses,
  WriteResponses,
  ExecuteResponses,
} from "./responses.js";

export type {
  TerminalCallbacks,
  ExecuteCallbacks,
} from "./terminal.js";

export type { RequestError, SigningKeys } from "mogh_auth_client";

export { clientError, terminal_methods } from "./terminal.js";
