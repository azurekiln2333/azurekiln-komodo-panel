/**
 * Komodo API composables: clients, login token bridge, the root
 * `GetUser` query, typed reads / writes / executions, permissions,
 * drafts and the shared UI preferences.
 *
 * All Komodo requests go through the vendored client
 * (`@/api/komodo-client`), so every RPC is type checked against the
 * generated Core types.
 */

import {
  KomodoClient,
  MoghAuth,
  Types,
  type ExecuteResponses,
  type ReadResponses,
  type RequestError,
  type WriteResponses,
} from "@/api/komodo-client";
import {
  computed,
  getCurrentScope,
  onScopeDispose,
  ref,
  shallowRef,
  watch,
  type ComputedRef,
  type Ref,
} from "vue";
import {
  clearAllQueries,
  getQueryData,
  getQueryDataUpdateCount,
  getQueryError,
  invalidateQueries,
  refetchQueries,
  setQueryData,
  useQuery,
  type MaybeRefOrGetter,
  type QueryKey,
  type UseQueryReturn,
} from "./query.ts";
import { knownTagIds } from "./tags.ts";
import { rememberDeletedResource } from "./deleted-resources.ts";
import { resourceTypeOfPath, type UsableResource } from "./targets.ts";
import {
  EXECUTION_ACTION_STATE_REQUERY_MS,
  hasMinimumPermissions,
  resourceTargetFromTerminalTarget,
  termMatchesTypeKeyword,
} from "./utils.ts";
import { shownDraft, clearLocalDrafts, userDraftKey } from "./drafts.ts";
import { lookupListItem } from "./list-item-lookup.ts";
import {
  NO_GRANT,
  askedAgain,
  configEditable,
  mustAskAgain,
  resourceGetKey,
  seeLevel,
} from "./config-access.ts";
import { handleWriteError } from "./write-error.ts";
import {
  handleReauthenticationRequired,
  needsReauthentication,
} from "./auth-state.ts";
import { toastWithTitle } from "./toast.ts";

// ============== CLIENT & TOKENS ==============

/** Where Komodo Core is reached (the panel's own origin behind the proxy). */
export const KOMODO_BASE_URL =
  (import.meta.env?.VITE_KOMODO_HOST || window.location.origin).replace(
    /\/+$/,
    "",
  );

/** A client sending `jwt`, by default this tab's current token. */
export function komodoClient(jwt = MoghAuth.LOGIN_TOKENS.jwt()) {
  return KomodoClient(KOMODO_BASE_URL, {
    type: "jwt",
    params: { jwt },
  });
}

/** Alias kept for call sites that read `komodo_client`. */
export const komodo_client = komodoClient;

/**
 * This tab's login token, `""` when signed out. Re-renders on every
 * change of the login tokens, in this tab or another one, and when Core
 * refuses the token (`LOGIN_TOKENS.refuse`).
 */
export function useJwt(): Ref<string> {
  const tokens = MoghAuth.LOGIN_TOKENS;
  const jwt = ref(tokens.jwt());
  const unsubscribe = tokens.subscribe(() => {
    jwt.value = tokens.jwt();
  });
  if (getCurrentScope()) {
    onScopeDispose(unsubscribe);
  }
  return jwt;
}

/**
 * The signed in user's id, from the token in this tab. `undefined` when
 * signed out.
 */
export function useCurrentUserId(): ComputedRef<string | undefined> {
  const jwt = useJwt();
  return computed(() => {
    if (!jwt.value) return undefined;
    try {
      return MoghAuth.extractUserIdFromJwt(jwt.value);
    } catch {
      return undefined;
    }
  });
}

let resetHooked = false;

/** The initial GetUser answer includes a failed attempt awaiting retry. */
const bootResolved = ref(false);

// Refusals leave the JWT string intact, so useJwt alone cannot signal them.
const tokenRefusalVersion = ref(0);
MoghAuth.LOGIN_TOKENS.subscribeRefusals(() => {
  tokenRefusalVersion.value += 1;
});

/**
 * Clear caches and the signed out user's drafts whenever the current
 * token changes (sign in, sign out, account switch), in this tab or
 * another one. Called once at the app root.
 */
export function setupResetOnUserChange(): () => void {
  if (resetHooked) return () => {};
  resetHooked = true;
  let previous = MoghAuth.LOGIN_TOKENS.jwt();
  const unsubscribe = MoghAuth.LOGIN_TOKENS.subscribe(() => {
    const next = MoghAuth.LOGIN_TOKENS.jwt();
    if (next === previous) return;
    const previousUser = previous ? safeUserId(previous) : undefined;
    clearAllQueries();
    setDoubtedJwt(undefined);
    bootResolved.value = !sendableJwt(next);
    if (previousUser) clearLocalDrafts({ userIds: [previousUser] });
    previous = next;
  });
  return unsubscribe;
}

function safeUserId(jwt: string): string | undefined {
  try {
    return MoghAuth.extractUserIdFromJwt(jwt);
  } catch {
    return undefined;
  }
}

/**
 * Whether there is a token, and Core hasn't refused it yet. Core counts
 * every request which fails auth against a per IP rate limit, which
 * logging in shares, so once a token is refused nothing sends it again
 * (`LOGIN_TOKENS.refuse`).
 */
export function sendableJwt(jwt: string | undefined): jwt is string {
  void tokenRefusalVersion.value;
  return !!jwt && !MoghAuth.LOGIN_TOKENS.isRefused(jwt);
}

/** Rejects `GetUser` without sending anything: no token to send. */
const NOT_SENT: RequestError = {
  status: 401,
  result: { error: "No token to send", trace: [] },
};

/** A proxy may answer 401 without Core's error body. Only trust Core for 403. */
export function isRefusedToken(e: unknown): boolean {
  return e === NOT_SENT ||
    (e as { status?: unknown } | null | undefined)?.status === 401 ||
    MoghAuth.isTokenRefusal(e, [401, 403]);
}

/**
 * Core's refusal (`403`) of the other requests of a disabled user,
 * whose token stays valid.
 */
const USER_NOT_ENABLED = "User is not enabled";

/**
 * Whether a read, write or execute failed for its token: Core refused
 * it (`401`), or its user is disabled (Core's `403` USER_NOT_ENABLED).
 * Any other `403` is a missing permission, which says nothing about the
 * token.
 */
function isRefusedSession(e: unknown) {
  return (
    MoghAuth.isTokenRefusal(e) ||
    (MoghAuth.isTokenRefusal(e, [403]) &&
      (e as RequestError).result?.error === USER_NOT_ENABLED)
  );
}

// ============== DOUBTED TOKENS ==============

/**
 * A token a read, write or execute came back refused for: Core refuses
 * it, or only its user is disabled. Until `GetUser` tells which, the
 * other queries hold off (`useIsAuthenticated`): each would count
 * against Core's per IP auth rate limit.
 */
const doubts = ref<string | undefined>(undefined);

function setDoubtedJwt(jwt: string | undefined) {
  if (doubts.value === jwt) return;
  doubts.value = jwt;
}

const getDoubtedJwt = () => doubts.value;

/** Whether this tab's token is doubted. */
const isTokenDoubted = computed(
  () =>
    doubts.value !== undefined && doubts.value === MoghAuth.LOGIN_TOKENS.jwt(),
);

/** Sends this tab's token, and doubts it when Core refuses it. */
function sendWithToken<T>(
  send: (client: ReturnType<typeof komodoClient>) => Promise<T>,
): Promise<T> {
  const jwt = MoghAuth.LOGIN_TOKENS.jwt();
  return send(komodoClient(jwt)).catch((e: unknown) => {
    if (isRefusedSession(e) && sendableJwt(jwt)) {
      setDoubtedJwt(jwt);
    }
    throw e;
  });
}

// ============== useUser ==============

const USER_QUERY_KEY: QueryKey = ["GetUser"];
const MAX_USER_RETRY_DELAY_MS = 15_000;

/**
 * The wait before trying `GetUser` again after a failure other than a
 * refused token: 2s doubling up to 15s (15s for a 429), with jitter so
 * tabs don't retry in step.
 */
function userRetryDelay(failures: number, e: unknown) {
  const delay =
    (e as { status?: unknown } | null | undefined)?.status === 429
      ? MAX_USER_RETRY_DELAY_MS
      : Math.min(2_000 * 2 ** failures, MAX_USER_RETRY_DELAY_MS);
  return delay * (0.8 + Math.random() * 0.4);
}

async function fetchUser(): Promise<Types.User> {
  // The token actually sent, which is the one to latch. Read on every
  // try: a retry may run after a sign out (eg. in another tab).
  const jwt = MoghAuth.LOGIN_TOKENS.jwt();
  if (!sendableJwt(jwt)) return Promise.reject(NOT_SENT);
  return komodoClient(jwt)
    .getUser()
    .then((user) => {
      // A disabled user stays doubted: Core refuses its other requests.
      if (user.enabled && getDoubtedJwt() === jwt) setDoubtedJwt(undefined);
      return user;
    })
    .catch((e: unknown) => {
      // Latch before the error reaches the observer, so the re-render it
      // triggers already sees the query disabled.
      if (isRefusedToken(e)) MoghAuth.LOGIN_TOKENS.refuse(jwt);
      throw e;
    });
}

/**
 * The app's only authenticated request while the stored token is
 * unproven. Every other authenticated query waits on it through
 * `useIsAuthenticated`, so a token Core rejects costs exactly one
 * rejected request.
 */
export function useUser() {
  const jwt = useJwt();
  const doubted = isTokenDoubted;

  // Another request was refused the token: ask Core about it now, rather
  // than at the next poll. A try in progress is kept, not restarted.
  watch(
    [doubted, jwt],
    ([isDoubted, token]) => {
      if (isDoubted && sendableJwt(token)) {
        refetchQueries(USER_QUERY_KEY, { cancelRefetch: false });
      }
    },
    { flush: "sync" },
  );

  const query = useQuery<Types.User>({
    queryKey: USER_QUERY_KEY,
    queryFn: () => fetchUser(),
    enabled: () => sendableJwt(jwt.value),
    refetchInterval: 30_000,
    retry: (_failures, e) => !isRefusedToken(e),
    retryDelay: userRetryDelay,
    placeholderData: "keepPrevious",
  });

  // A retry updates failureCount before it stores an error. Show WaitingForCore
  // on the first failure, even while the request keeps retrying.
  watch(
    [
      () => query.data.value,
      () => query.error.value,
      () => query.failureCount.value,
      () => query.failureReason.value,
      jwt,
    ],
    ([data, error, failures, reason, token]) => {
      const settled =
        data !== undefined ||
        error !== undefined ||
        failures >= 1 ||
        reason !== undefined ||
        !sendableJwt(token);
      if (settled) bootResolved.value = true;
    },
    { immediate: true, flush: "sync" },
  );

  return query;
}

/** Whether the first `GetUser` answer (any answer) has arrived. */
export function useBootResolved(): Ref<boolean> {
  return bootResolved;
}

/**
 * Whether Core has confirmed the stored token, via the single request
 * `useUser` makes at the app root. Doesn't make a request of its own.
 *
 * False again as soon as Core refuses the token, though the user it
 * loaded before stays cached: the queries waiting on this stop sending
 * the refused token.
 */
export function useIsAuthenticated(): ComputedRef<boolean> {
  // Reactive on the cache entry (getQueryEntry reads the refs) and on
  // the doubted token.
  const doubted = isTokenDoubted;
  return computed(() => {
    if (doubted.value) return false;
    const data = getQueryData<Types.User>(USER_QUERY_KEY);
    if (data === undefined) return false;
    return !isRefusedToken(getQueryError(USER_QUERY_KEY));
  });
}

export function useUserInvalidate() {
  return () => {
    invalidateQueries(USER_QUERY_KEY);
  };
}

/**
 * Asks Core for the user again, like `useUserInvalidate`, but leaves a
 * try already in progress (eg. retrying while Core doesn't answer) to
 * go on with its backoff, rather than restarting it.
 */
export function useUserRecheck() {
  return () => {
    refetchQueries(USER_QUERY_KEY, { cancelRefetch: false });
  };
}

// ============== READS ==============

type ReadType = Types.ReadRequest["type"];
type WriteType = Types.WriteRequest["type"];
type ExecuteType = Types.ExecuteRequest["type"];

export type ReadParams<T extends ReadType> = Extract<
  Types.ReadRequest,
  { type: T }
>["params"];

export interface UseReadOptions {
  enabled?: MaybeRefOrGetter<boolean>;
  refetchInterval?: MaybeRefOrGetter<number | false | undefined>;
  placeholderData?: unknown | "keepPrevious";
  retry?: boolean | ((failureCount: number, error: unknown) => boolean | number);
  onSuccess?: (data: unknown) => void;
}

/**
 * A typed Core read (`/read`), gated on the proven session. `params`
 * may be a plain object or a getter / ref: a route param change
 * refetches, and the query key is `[type, params]` so invalidations by
 * `[type]` reach it.
 */
export function useRead<T extends ReadType>(
  type: T,
  params: MaybeRefOrGetter<ReadParams<T>>,
  options: UseReadOptions = {},
): UseQueryReturn<ReadResponses[T]> {
  const authenticated = useIsAuthenticated();
  const resolvedParams = () => toValueSafe(params);
  return useQuery<ReadResponses[T]>({
    queryKey: () => [type, resolvedParams()] as QueryKey,
    queryFn: () =>
      sendWithToken((client) =>
        client.read(type, resolvedParams() as never),
      ) as Promise<ReadResponses[T]>,
    enabled: () => authenticated.value && toValueSafe(options.enabled ?? true),
    refetchInterval: options.refetchInterval,
    placeholderData: options.placeholderData as
      | ReadResponses[T]
      | "keepPrevious"
      | undefined,
    retry:
      options.retry === undefined
        ? undefined
        : options.retry === false
          ? 0
          : options.retry === true
            ? 3
            : options.retry,
    onSuccess: options.onSuccess as ((data: ReadResponses[T]) => void) | undefined,
  });
}

function toValueSafe<T>(source: MaybeRefOrGetter<T>): T {
  if (typeof source === "function") return (source as () => T)();
  if (
    source &&
    typeof source === "object" &&
    "value" in (source as Record<string, unknown>)
  ) {
    return (source as Ref<T>).value;
  }
  return source as T;
}

/** A read sent like `useRead`'s, for several reads at once. */
export function sendRead<T extends ReadType>(
  type: T,
  params: ReadParams<T>,
): Promise<ReadResponses[T]> {
  return sendWithToken((client) =>
    client.read(type, params as never),
  ) as Promise<ReadResponses[T]>;
}

/**
 * `useRead` for a whole request, which may not be known (yet), eg. an
 * optional prop. The query is skipped while `request` is undefined.
 */
export function useReadRequest(
  request: MaybeRefOrGetter<Types.ReadRequest | undefined>,
  config: { refetchInterval?: number } = {},
): UseQueryReturn<unknown> {
  const authenticated = useIsAuthenticated();
  const resolved = () => toValueSafe(request);
  return useQuery<unknown>({
    queryKey: () => [resolved()?.type, resolved()?.params] as QueryKey,
    queryFn: () => {
      const r = resolved();
      if (!r) return Promise.resolve(undefined);
      return sendWithToken((client) => client.read(r.type, r.params as never));
    },
    enabled: () => authenticated.value && !!resolved(),
    refetchInterval: config.refetchInterval,
  });
}

// ============== INVALIDATION ==============

/**
 * Invalidate reads by `[type]` or `[type, params]` keys. `useInvalidate()`
 * returns the invalidator, which takes any number of keys.
 */
export function useInvalidate() {
  return (...keys: Array<[ReadType] | [ReadType, unknown]>) => {
    for (const key of keys) invalidateQueries(key as QueryKey);
  };
}

/**
 * `useExecute` options re-querying a resource's action state shortly
 * after an execution was accepted, so its buttons show it running.
 */
export function useInvalidateActionStateAfter(
  key: Extract<ReadType, `Get${string}ActionState`>,
) {
  const invalidate = useInvalidate();
  return {
    onSuccess: () =>
      setTimeout(
        () => invalidate([key]),
        EXECUTION_ACTION_STATE_REQUERY_MS,
      ),
  };
}

// ============== WRITES ==============

const RESOURCE_WRITE_REGEX =
  /^(Create|Update|Rename|Delete|Copy)(Swarm|Server|Stack|Deployment|Build|Repo|Procedure|Action|ResourceSync|Builder|Alerter)$/;

/** The param key each `Get<Resource>` read takes its id / name under. */
const GET_RESOURCE_PARAM: { [key in UsableResource]: string } = {
  Swarm: "swarm",
  Server: "server",
  Stack: "stack",
  Deployment: "deployment",
  Build: "build",
  Repo: "repo",
  Procedure: "procedure",
  Action: "action",
  ResourceSync: "sync",
  Builder: "builder",
  Alerter: "alerter",
};

function invalidateResourceReads(resource: string) {
  return invalidateQueries(
    [`Get${resource}`],
    [`List${resource}s`],
    [`ListFull${resource}s`],
    [`Get${resource}sSummary`],
  );
}

/**
 * Writes which change a resource (its file contents / pending changes)
 * without returning it, by the resource type.
 */
const RESOURCE_CONTENT_WRITES: { [type: string]: UsableResource } = {
  WriteStackFileContents: "Stack",
  WriteBuildFileContents: "Build",
  WriteSyncFileContents: "ResourceSync",
  CommitSync: "ResourceSync",
};

/**
 * Resync the reads a successful write invalidates.
 *
 * `onUpdate` in `lib/socket` does this too when the resulting Update
 * comes in over the websocket, but a write must not depend on that: a
 * dead or half open socket would otherwise leave the page rendering the
 * pre-write config.
 */
function resyncAfterWrite(
  type: string,
  data: unknown,
  variables: unknown,
) {
  const contentResource = RESOURCE_CONTENT_WRITES[type];
  if (contentResource) {
    invalidateResourceReads(contentResource);
    return;
  }

  if (type === "UpdateResourceMeta") {
    const target = (variables as Types.UpdateResourceMeta | undefined)?.target;
    if (target && target.type !== "System") {
      invalidateResourceReads(target.type);
      invalidateQueries(["ListTags"]);
    }
    return;
  }

  const match = RESOURCE_WRITE_REGEX.exec(type);
  if (!match) return;
  const [, operation, resource] = match;

  // `Update<Resource>` returns exactly the `Get<Resource>` response, so
  // the fresh config can go straight into the cache.
  if (operation === "Update") {
    const id = (variables as { id?: string } | undefined)?.id;
    const param = GET_RESOURCE_PARAM[resource as UsableResource];
    if (id && param) {
      setQueryData([`Get${resource}`, { [param]: id }], data);
    }
  }

  // The toast of the delete's Update names it, when the lists no longer do.
  if (operation === "Delete") rememberDeletedResource(data);

  invalidateResourceReads(resource);
}

function showRequestError(
  kind: "Write" | "Execute",
  type: string,
  e: RequestError | undefined,
) {
  console.log(`${kind} error:`, e);
  toastWithTitle(
    `${kind} request ${type} failed`,
    requestErrorMessage(e),
    "error",
  );
}

export interface MutationOptions<TData, TParams> {
  onSuccess?: (data: TData, params: TParams) => void | Promise<void>;
  onError?: (error: RequestError, params: TParams) => void;
  /** An error toast is pushed automatically (default true). */
  showErrorToast?: boolean;
}

export interface MutationReturn<TData, TParams> {
  mutate: (params: TParams) => void;
  mutateAsync: (params: TParams) => Promise<TData>;
  isPending: Ref<boolean>;
  error: Ref<RequestError | undefined>;
}

/**
 * A secret-safe mutation hook: it never retains the request params or
 * the answer after it settles (many carry credentials), so callers take
 * the answer in `onSuccess` or after `mutateAsync`.
 */
function useSecretMutation<TData, TParams>(
  kind: "Write" | "Execute",
  type: string,
  send: (params: TParams) => Promise<TData>,
  options: MutationOptions<TData, TParams> = {},
): MutationReturn<TData, TParams> {
  const isPending = ref(false);
  const error = shallowRef<RequestError | undefined>(undefined);

  const mutateAsync = async (params: TParams): Promise<TData> => {
    isPending.value = true;
    error.value = undefined;
    try {
      const data = await send(params);
      options.onSuccess?.(data, params);
      return data;
    } catch (e) {
      const err = e as RequestError;
      error.value = err;
      options.onError?.(err, params);
      if (kind === "Write" && needsReauthentication(err)) {
        handleWriteError(err, {
          reauthenticate: handleReauthenticationRequired,
          showFailure: () => {},
        });
      } else if (options.showErrorToast !== false) {
        showRequestError(kind, type, err);
      }
      throw err;
    } finally {
      isPending.value = false;
    }
  };

  return {
    mutate: (params: TParams) => {
      void mutateAsync(params).catch(() => {
        // The error toast already shown; callers using mutate don't await.
      });
    },
    mutateAsync,
    isPending,
    error,
  };
}

/**
 * A typed `/write` request: secret-safe (forgets each request once
 * settled), auto-resyncs the reads a successful write invalidates, and
 * intercepts Core's reauthentication `403` to open the ReauthModal.
 */
export function useWrite<T extends WriteType>(
  type: T,
  options: MutationOptions<WriteResponses[T], WriteParams<T>> = {},
): MutationReturn<WriteResponses[T], WriteParams<T>> {
  return useSecretMutation<WriteResponses[T], WriteParams<T>>(
    "Write",
    type,
    async (params) => {
      const data = await sendWithToken((client) =>
        client.write(type, params as never),
      );
      resyncAfterWrite(type, data, params);
      return data as WriteResponses[T];
    },
    options,
  );
}

export type WriteParams<T extends WriteType> = Extract<
  Types.WriteRequest,
  { type: T }
>["params"];

/**
 * A typed `/execute` request, secret-safe like `useWrite`.
 */
export function useExecute<T extends ExecuteType>(
  type: T,
  options: MutationOptions<ExecuteResponses[T], ExecuteParams<T>> = {},
): MutationReturn<ExecuteResponses[T], ExecuteParams<T>> {
  return useSecretMutation<ExecuteResponses[T], ExecuteParams<T>>(
    "Execute",
    type,
    (params) =>
      sendWithToken((client) =>
        client.execute(type, params as never),
      ) as Promise<ExecuteResponses[T]>,
    options,
  );
}

export type ExecuteParams<T extends ExecuteType> = Extract<
  Types.ExecuteRequest,
  { type: T }
>["params"];

/** How long `waitForUpdate` follows an execution before giving up. */
const WAIT_FOR_UPDATE_MS = 30 * 60_000;

/**
 * The Update of an execution once it is complete. The execute calls
 * answer as soon as the Update is created, before the execution ran
 * (its `success` is still `true` then): this polls it until complete.
 */
export async function waitForUpdate(
  update: Types.Update,
): Promise<Types.Update> {
  if (update.status === Types.UpdateStatus.Complete) return update;
  const id = update._id?.$oid ?? "";
  return await sendWithToken((client) =>
    client.poll_update_until_complete(id, { timeout_ms: WAIT_FOR_UPDATE_MS }),
  );
}

/** A readable message for what `waitForUpdate` rejects with. */
export function requestErrorMessage(e: unknown): string {
  return (
    (e as Partial<RequestError> | undefined)?.result?.error ?? String(e)
  );
}

// ============== PERMISSIONS ==============

/**
 * The user's permission level on `target`, undefined while it loads
 * (and without a target, which asks nothing). An admin's is Write (not
 * asked).
 */
export function usePermissionLevel(
  target: Types.ResourceTarget | undefined,
): ComputedRef<Types.PermissionLevel | undefined> {
  const user = useUser().data;
  const permission = useRead(
    "GetPermission",
    () => ({ target: target ?? { type: "System", id: "" } }),
    { enabled: () => !!target?.id && !!user.value && !user.value.admin },
  ).data;
  return computed(() => {
    if (!target?.id || !user.value) return undefined;
    if (user.value.admin) return Types.PermissionLevel.Write;
    const perms = permission.value as
      | Types.PermissionLevelAndSpecifics
      | Types.PermissionLevel
      | undefined;
    return typeof perms === "string" ? perms : perms?.level;
  });
}

export interface Permissions {
  level: Types.PermissionLevel;
  canRead: boolean;
  canWrite: boolean;
  canExecute: boolean;
  canCreate: boolean;
  specific: Types.SpecificPermission[];
  specificLogs: boolean;
  specificInspect: boolean;
  specificTerminal: boolean;
  specificAttach: boolean;
  specificProcesses: boolean;
}

/**
 * What the current user may do on a target: read / execute / write /
 * create, plus the SpecificPermissions (Logs, Inspect, Terminal, ...).
 */
export function usePermissions(target: Types.ResourceTarget): ComputedRef<Permissions> {
  const user = useUser().data;
  const perms = useRead(
    "GetPermission",
    () => ({ target: { type: target.type, id: target.id } }),
    { enabled: () => (user.value ? !user.value.admin : false) },
  ).data;
  const info = useRead("GetCoreInfo", {}).data;

  return computed<Permissions>(() => {
    const ui_write_disabled = info.value?.ui_write_disabled ?? false;
    const disable_non_admin_create =
      info.value?.disable_non_admin_create ?? false;

    if (user.value?.admin) {
      return {
        level: Types.PermissionLevel.Write,
        canRead: true,
        canWrite: !ui_write_disabled,
        canExecute: true,
        canCreate: true,
        specific: Object.values(Types.SpecificPermission),
        specificLogs: true,
        specificInspect: true,
        specificTerminal: true,
        specificAttach: true,
        specificProcesses: true,
      };
    }

    const raw = perms.value as
      | Types.PermissionLevelAndSpecifics
      | Types.PermissionLevel
      | undefined;
    const level =
      (raw && typeof raw === "string" ? raw : raw?.level) ??
      Types.PermissionLevel.None;
    const specific =
      (raw && typeof raw === "string" ? [] : raw?.specific) ?? [];

    const canRead =
      level !== Types.PermissionLevel.None ||
      specific.includes(Types.SpecificPermission.Inspect);
    const canWrite = !ui_write_disabled && level === Types.PermissionLevel.Write;
    const canExecute = hasMinimumPermissions(
      { level, specific },
      Types.PermissionLevel.Execute,
    );
    const canCreate = canCreateResource(
      target.type,
      user.value,
      disable_non_admin_create,
    );

    return {
      level,
      canRead,
      canWrite,
      canExecute,
      canCreate,
      specific,
      specificLogs: specific.includes(Types.SpecificPermission.Logs),
      specificInspect: specific.includes(Types.SpecificPermission.Inspect),
      specificTerminal: specific.includes(Types.SpecificPermission.Terminal),
      specificAttach: specific.includes(Types.SpecificPermission.Attach),
      specificProcesses: specific.includes(Types.SpecificPermission.Processes),
    };
  });
}

/** Mirrors the backend `user_can_create` for each resource type. */
function canCreateResource(
  type: UsableResource | "System",
  user: Types.User | undefined,
  disable_non_admin_create: boolean,
): boolean {
  if (!user) return false;
  if (user.admin) return true;
  switch (type) {
    case "Server":
      return !disable_non_admin_create && !!user.create_server_permissions;
    case "Build":
      return !disable_non_admin_create && !!user.create_build_permissions;
    // Admin only server side
    case "Alerter":
    case "Builder":
    case "Action":
    case "ResourceSync":
      return false;
    default:
      return !disable_non_admin_create;
  }
}

/** Whether the current user can create the given resource type. */
export function useCanCreate(
  type: MaybeRefOrGetter<UsableResource | undefined>,
): ComputedRef<boolean> {
  const user = useUser().data;
  // Hoisted out of the computed: a query hook must run once at setup, not on
  // every dependency change.
  const coreInfo = useRead("GetCoreInfo", {}).data;
  return computed(() => {
    const resolved = toValueSafe(type);
    if (!resolved) return false;
    return canCreateResource(
      resolved,
      user.value,
      coreInfo.value?.disable_non_admin_create ?? false,
    );
  });
}

/**
 * `usePermissions`' `canWrite` for the editors of a resource's config
 * (its config page, its Info tab files): only on a config Core sent
 * with Write (`configEditable`). Write granted while the page is open
 * asks the resource's Get again, read only until it answered.
 */
export function useConfigCanWrite(target: {
  type: UsableResource;
  id: string;
}): ComputedRef<boolean> {
  const permissions = usePermissions(target);
  const level = usePermissionLevel(target);
  const key = computed(() => resourceGetKey(target.type, target.id));
  let grant = NO_GRANT;
  const updates = ref(getQueryDataUpdateCount(key.value));

  watch(
    [level, key],
    () => {
      const seen = seeLevel(grant, level.value);
      if (seen !== grant) grant = seen;
      if (mustAskAgain(seen)) {
        const count = getQueryDataUpdateCount(key.value);
        grant = askedAgain(grant, count);
        invalidateQueries(key.value);
      }
      updates.value = getQueryDataUpdateCount(key.value);
    },
    { immediate: true, flush: "sync" },
  );

  return computed(() =>
    configEditable(permissions.value.canWrite, grant, updates.value),
  );
}

export function useTerminalTargetPermissions(target: Types.TerminalTarget) {
  return usePermissions(resourceTargetFromTerminalTarget(target));
}

// ============== LOCAL STORAGE & DRAFTS ==============

/** A reactive `localStorage` entry (JSON encoded), with safe fallbacks. */
export function useLocalStorage<T>(
  key: MaybeRefOrGetter<string>,
  defaultValue: T,
): Ref<T> {
  const read = (k: string): T => {
    try {
      const raw = localStorage.getItem(k);
      if (raw === null) return defaultValue;
      return JSON.parse(raw) as T;
    } catch {
      return defaultValue;
    }
  };
  const state = ref<T>(read(toValueSafe(key))) as Ref<T>;
  watch(
    () => toValueSafe(key),
    (k) => {
      state.value = read(k);
    },
  );
  watch(
    state,
    (value) => {
      try {
        localStorage.setItem(toValueSafe(key), JSON.stringify(value));
      } catch {
        // storage unavailable, keep working in memory
      }
    },
    { deep: true },
  );
  return state;
}

export interface LocalDraft<T> {
  draft: Ref<T>;
  setDraft: (value: T) => void;
  removeDraft: () => void;
}

/**
 * An unsaved draft (a config update, file edits), stored under the
 * current user (`userDraftKey`): another user of the browser never sees
 * it. `readOnly` (a page which can't be saved) shows `defaultValue`
 * instead of the stored draft (`shownDraft`).
 */
export function useLocalDraft<T>({
  key,
  defaultValue,
  readOnly = false,
}: {
  key: string;
  defaultValue: T;
  readOnly?: boolean | Ref<boolean>;
}): LocalDraft<T> {
  const userId = useCurrentUserId();
  const storageKey = computed(() => userDraftKey(userId.value, key));
  const stored = ref<T>(defaultValue) as Ref<T>;

  const load = () => {
    try {
      const raw = localStorage.getItem(storageKey.value);
      stored.value = raw === null ? defaultValue : (JSON.parse(raw) as T);
    } catch {
      stored.value = defaultValue;
    }
  };
  load();
  watch(storageKey, load);

  const setDraft = (value: T) => {
    stored.value = value;
    try {
      localStorage.setItem(storageKey.value, JSON.stringify(value));
    } catch {
      // storage unavailable
    }
  };
  const removeDraft = () => {
    stored.value = defaultValue;
    try {
      localStorage.removeItem(storageKey.value);
    } catch {
      // storage unavailable
    }
  };

  const draft = computed(() =>
    shownDraft(stored.value, toValueSafe(readOnly), defaultValue),
  );

  return { draft, setDraft, removeDraft };
}

// ============== SEARCH & FILTERS ==============

export interface DebouncedTermSearch {
  search: Ref<string>;
  setSearch: (value: string) => void;
  terms: ComputedRef<string[]>;
}

/**
 * A debounced search box: `search` is what the input binds, `terms` the
 * lower cased words after the debounce (what a query sends).
 */
export function useDebouncedTermSearch(
  props: {
    debounce?: number;
    onUpdate?: () => void;
    localStorageKey?: string;
  } = {},
): DebouncedTermSearch {
  const { debounce = 200, onUpdate, localStorageKey } = props;
  const initial = (() => {
    if (!localStorageKey) return "";
    try {
      const raw = localStorage.getItem(localStorageKey);
      if (raw === null) return "";
      try {
        const parsed = JSON.parse(raw);
        return typeof parsed === "string" ? parsed : "";
      } catch {
        return raw;
      }
    } catch {
      return "";
    }
  })();
  const search = ref(initial);
  const debounced = ref(initial);
  let timer: ReturnType<typeof setTimeout> | undefined;
  watch(
    search,
    (value) => {
      if (localStorageKey) {
        try {
          localStorage.setItem(localStorageKey, JSON.stringify(value));
        } catch {
          // storage unavailable
        }
      }
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => {
        debounced.value = value;
        onUpdate?.();
      }, debounce);
    },
    { flush: "sync" },
  );
  const terms = computed(() =>
    debounced.value
      .toLowerCase()
      .split(" ")
      .map((term) => term.trim())
      .filter(Boolean),
  );
  return {
    search,
    setSearch: (value: string) => {
      search.value = value;
    },
    terms,
  };
}

/** The tag filter's stored ids (per browser). */
const tagsFilter = useLocalStorage<string[]>("azurekiln.komodo.tags-filter", []);

/**
 * The global tag filter: `tags` holds only the ids of tags which still
 * exist once `ListTags` loads (`knownTagIds`), so a deleted tag's id is
 * neither shown nor sent (Core answers an unknown tag with a 404).
 */
export function useTagsFilter() {
  const allTags = useRead("ListTags", {}).data;
  const stored = tagsFilter;
  const tags = computed(() =>
    knownTagIds(stored.value, allTags.value as { _id?: { $oid: string } }[] | undefined),
  );
  const setTags = (next: string[]) => {
    stored.value = next;
  };
  const addTag = (tagId: string) => {
    stored.value = [
      ...knownTagIds(
        stored.value,
        allTags.value as { _id?: { $oid: string } }[] | undefined,
      ).filter((id) => id !== tagId),
      tagId,
    ];
  };
  const removeTag = (tagId: string) => {
    stored.value = knownTagIds(
      stored.value,
      allTags.value as { _id?: { $oid: string } }[] | undefined,
    ).filter((id) => id !== tagId);
  };
  const clearTags = () => {
    stored.value = [];
  };
  /*
   * Call sites use this both ways: `tags.value` (a ref) and `tags.setTags(…)`
   * (the helpers). Returning the ComputedRef with the helpers attached keeps
   * both working without either side having to change.
   */
  return Object.assign(tags, { setTags, addTag, removeTag, clearTags });
}

/** Whether a search term names a resource type (`stacks`, `cont`). */
export function useResourceParamType(segment: string | undefined) {
  return resourceTypeOfPath(segment);
}

export { termMatchesTypeKeyword };

// ============== PREFERENCES ==============

export interface DashboardPreferences {
  showServerStats: boolean;
  showTables: boolean;
}

const dashboardPreferences = useLocalStorage<DashboardPreferences>(
  "azurekiln.komodo.dashboard-preferences",
  { showServerStats: false, showTables: false },
);

export function useDashboardPreferences() {
  const updatePreference = <K extends keyof DashboardPreferences>(
    key: K,
    value: DashboardPreferences[K],
  ) => {
    dashboardPreferences.value = {
      ...dashboardPreferences.value,
      [key]: value,
    };
  };
  const togglePreference = <K extends keyof DashboardPreferences>(key: K) => {
    updatePreference(key, !dashboardPreferences.value[key] as DashboardPreferences[K]);
  };
  return {
    preferences: dashboardPreferences,
    updatePreference,
    togglePreference,
  };
}

const serverShowStats = useLocalStorage<boolean>(
  "azurekiln.komodo.server-show-stats",
  true,
);
export function useServerShowStats() {
  return serverShowStats;
}

const statsGranularity = useLocalStorage<string>(
  "azurekiln.komodo.stats-granularity",
  "1-min",
);
export function useStatsGranularity() {
  return statsGranularity;
}

export type SettingsView =
  | "Variables"
  | "Tags"
  | "Builders"
  | "Alerters"
  | "Providers"
  | "Users"
  | "Login"
  | "Onboard"
  | "Supporter";

const settingsView = useLocalStorage<SettingsView>(
  "azurekiln.komodo.settings-view",
  "Variables",
);
export function useSettingsView() {
  return settingsView;
}

// ============== TITLE & RECENTS ==============

/** Sets `document.title` to `<title> | <Core title>` (or the Core title). */
export function useSetTitle(title: MaybeRefOrGetter<string | undefined>) {
  const info = useRead("GetCoreInfo", {}).data;
  watch(
    [() => toValueSafe(title), info],
    ([more, coreInfo]) => {
      const full = more
        ? `${more} | ${coreInfo?.title}`
        : coreInfo?.title;
      if (full) document.title = full;
    },
    { immediate: true },
  );
}

/**
 * Records a resource view in the user's recently viewed list when the
 * page is left (and when it mounts, if the resource exists).
 */
export function usePushRecentlyViewed(target: {
  type: Types.ResourceTarget["type"];
  id: string;
}) {
  const userInvalidate = useUserInvalidate();
  const { mutate: push } = useWrite("PushRecentlyViewed", {
    onSuccess: () => userInvalidate(),
    showErrorToast: false,
  });
  const exists = useListItemQuery(target.type as UsableResource, target.id);
  watch(
    () => exists.data.value?.length,
    (length) => {
      if (length) push({ resource: { type: target.type, id: target.id } });
    },
    { immediate: true },
  );
  onScopeDispose(() => {
    push({ resource: { type: target.type, id: target.id } });
  });
  return () => push({ resource: { type: target.type, id: target.id } });
}

// ============== LIST ITEM LOOKUP ==============

const LIST_ITEM_BATCH_MS = 10;

interface ListItemBatch {
  names: Set<string>;
  promise: Promise<Map<string, Types.ResourceListItem<unknown>>>;
}

const listItemBatches = new Map<string, ListItemBatch>();

function batchedListItemFetch(
  type: UsableResource,
  name: string,
): Promise<Types.ResourceListItem<unknown>[]> {
  const bucket = type;
  let batch = listItemBatches.get(bucket);
  if (!batch) {
    const names = new Set<string>();
    const promise = new Promise<Types.ResourceListItem<unknown>[]>(
      (resolve, reject) => {
        setTimeout(() => {
          listItemBatches.delete(bucket);
          sendWithToken((client) =>
            client.read(`List${type}s`, {
              query: { names: [...names] },
              // limit: 0 so large batches aren't truncated to the default page size
              limit: 0,
            } as never),
          ).then(
            (resources) => resolve(resources as Types.ResourceListItem<unknown>[]),
            reject,
          );
        }, LIST_ITEM_BATCH_MS);
      },
    ).then((resources) => {
      const map = new Map<string, Types.ResourceListItem<unknown>>();
      for (const resource of resources) {
        map.set(resource.id, resource);
        map.set(resource.name, resource);
      }
      return map;
    });
    batch = { names, promise };
    listItemBatches.set(bucket, batch);
  }
  batch.names.add(name);
  return batch.promise.then((map) => {
    const resource = map.get(name);
    return resource ? [resource] : [];
  });
}

/**
 * The underlying query for `useListItem`. The query key mirrors the
 * plain `useRead("List<Type>s", { query: { names: [id] } })` call, so
 * cache entries are shared and prefix invalidations reach these too.
 */
export function useListItemQuery(
  type: UsableResource,
  id: string | undefined,
  refetchInterval: number | false = 15_000,
) {
  const authenticated = useIsAuthenticated();
  return useQuery<Types.ResourceListItem<unknown>[]>({
    queryKey: () => [
      `List${type}s`,
      { query: { names: id ? [id] : [] } },
    ] as QueryKey,
    queryFn: () => batchedListItemFetch(type, id!),
    enabled: () => authenticated.value && !!id,
    refetchInterval,
  });
}

export function useListItem<T extends UsableResource>(
  type: T,
  id: string | undefined,
  useName?: boolean,
  refetchInterval?: number | false,
): ReadResponses[`List${T}s`][number] | undefined {
  return lookupListItem<Types.ResourceListItem<unknown>>({
    type,
    id,
    useName,
    refetchInterval,
    authenticated: isAuthenticatedSync(),
    fetchList: (wanted) => batchedListItemFetch(type, wanted),
  }) as ReadResponses[`List${T}s`][number] | undefined;
}

/**
 * Synchronous authenticated check for the pure lookup path: reads the
 * same reactive refs as `useIsAuthenticated` without building a computed.
 */
function isAuthenticatedSync(): boolean {
  if (isTokenDoubted.value) return false;
  const data = getQueryData<Types.User>(USER_QUERY_KEY);
  if (data === undefined) return false;
  return !isRefusedToken(getQueryError(USER_QUERY_KEY));
}

export type ResourceMap = {
  [Resource in UsableResource]: Types.ResourceListItem<unknown>[] | undefined;
};

/** Every resource list (for omni search & the dashboard summary). */
export function useAllResources(
  terms?: string[],
  limit?: number,
  refetchInterval?: number,
  enabled?: boolean,
): ComputedRef<ResourceMap> {
  const options = {
    refetchInterval,
    enabled,
    placeholderData: "keepPrevious" as const,
  };
  // A term naming the type ('stacks', ...) scopes the search to it, it
  // isn't part of the names searched.
  const params = (keyword: string) => ({
    query: {
      terms: terms?.filter((term) => !termMatchesTypeKeyword(keyword, term)),
    },
    limit,
  });
  const Swarm = useRead("ListSwarms", params("swarms"), options).data;
  const Server = useRead("ListServers", params("servers"), options).data;
  const Stack = useRead("ListStacks", params("stacks"), options).data;
  const Deployment = useRead("ListDeployments", params("deployments"), options).data;
  const Build = useRead("ListBuilds", params("builds"), options).data;
  const Repo = useRead("ListRepos", params("repos"), options).data;
  const Procedure = useRead("ListProcedures", params("procedures"), options).data;
  const Action = useRead("ListActions", params("actions"), options).data;
  const Builder = useRead("ListBuilders", params("builders"), options).data;
  const Alerter = useRead("ListAlerters", params("alerters"), options).data;
  const ResourceSync = useRead("ListResourceSyncs", params("syncs"), options).data;
  return computed(() => ({
    Swarm: Swarm.value as Types.ResourceListItem<unknown>[] | undefined,
    Server: Server.value as Types.ResourceListItem<unknown>[] | undefined,
    Stack: Stack.value as Types.ResourceListItem<unknown>[] | undefined,
    Deployment: Deployment.value as Types.ResourceListItem<unknown>[] | undefined,
    Build: Build.value as Types.ResourceListItem<unknown>[] | undefined,
    Repo: Repo.value as Types.ResourceListItem<unknown>[] | undefined,
    Procedure: Procedure.value as Types.ResourceListItem<unknown>[] | undefined,
    Action: Action.value as Types.ResourceListItem<unknown>[] | undefined,
    Builder: Builder.value as Types.ResourceListItem<unknown>[] | undefined,
    Alerter: Alerter.value as Types.ResourceListItem<unknown>[] | undefined,
    ResourceSync: ResourceSync.value as Types.ResourceListItem<unknown>[] | undefined,
  }));
}

/** Whether Komodo has no resources at all. */
export function useNoResources(): ComputedRef<boolean> {
  const resources = useAllResources();
  return computed(() =>
    Object.values(resources.value).every((list) => !list || list.length === 0),
  );
}

// ============== SHIFT KEY LISTENER ==============

const IGNORED_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/**
 * Calls `handler` when `shift+<key>` is pressed, ignoring inputs,
 * textareas, contenteditable regions and the Monaco editor.
 */
export function useShiftKeyListener(key: string, handler: () => void) {
  const onKeyDown = (event: KeyboardEvent) => {
    if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (event.key.toLowerCase() !== key.toLowerCase()) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (
      IGNORED_TAGS.has(target.tagName) ||
      target.isContentEditable ||
      target.closest(".monaco-editor")
    ) {
      return;
    }
    handler();
  };
  window.addEventListener("keydown", onKeyDown);
  if (getCurrentScope()) {
    onScopeDispose(() => window.removeEventListener("keydown", onKeyDown));
  }
  return () => window.removeEventListener("keydown", onKeyDown);
}

export { clearAllQueries, getQueryData };
