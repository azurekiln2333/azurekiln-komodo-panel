<script setup lang="ts">
/**
 * Account menu: the signed-in user's avatar, the multi-account switcher, and
 * Profile / Add Account / Sign Out.
 *
 * Multi-account works from `MoghAuth.LOGIN_TOKENS`: every token in local
 * storage is a signed-in user, so switching is "make this token this tab's
 * token" and signing out is "drop that token". Core never sees more than the
 * one token the next request carries.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { MoghAuth } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { komodoClient, useUser } from "@/lib/hooks";
import { toast } from "@/lib/toast";

const { t } = useI18n();
const router = useRouter();

const open = ref(false);
const root = ref<HTMLElement | null>(null);

const userQuery = useUser() as unknown as { data?: unknown };

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

interface UserRow {
  _id?: { $oid?: string } | string;
  id?: string;
  username?: string;
  admin?: boolean;
  avatar?: string;
}

const user = computed(() => unwrap<UserRow>(userQuery.data));

const userId = computed(() => {
  const raw = user.value?._id;
  if (typeof raw === "string") return raw;
  return raw?.$oid ?? user.value?.id ?? "";
});

const initials = computed(() => {
  const name = user.value?.username ?? "?";
  return name.slice(0, 2).toUpperCase();
});

/** Every user with a stored token, this tab's user first. */
interface AccountEntry {
  userId: string;
  username: string;
  current: boolean;
}

const accounts = ref<AccountEntry[]>([]);

/**
 * Resolved names of the other stored accounts.
 *
 * One plain `GetUsername` per unknown user id, cached here: a `useRead`
 * inside a `computed` would register a new query observer on every
 * re-evaluation, and this component mounts on every page.
 */
const usernames = ref<Map<string, string>>(new Map());
const requested = new Set<string>();

function refreshAccounts() {
  const tokens = MoghAuth.LOGIN_TOKENS;
  // `accounts()` is the store's real API (this tab's user first); there is no
  // `userIds()` accessor on `LoginTokensStore`.
  const stored = tokens.accounts();
  const currentId = userId.value;

  accounts.value = stored.map(({ user_id }) => ({
    userId: user_id,
    username:
      user_id === currentId
        ? (user.value?.username ?? user_id)
        : (usernames.value.get(user_id) ?? user_id),
    current: user_id === currentId,
  }));
}

watch(open, (isOpen) => {
  if (isOpen) {
    refreshAccounts();
    document.addEventListener("pointerdown", onDocPointerDown);
    document.addEventListener("keydown", onKey);
  } else {
    document.removeEventListener("pointerdown", onDocPointerDown);
    document.removeEventListener("keydown", onKey);
  }
});

function onDocPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Escape") open.value = false;
}

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocPointerDown);
  document.removeEventListener("keydown", onKey);
});

function switchTo(account: AccountEntry) {
  if (account.current) {
    open.value = false;
    return;
  }
  MoghAuth.LOGIN_TOKENS.change(account.userId);
  open.value = false;
  // Force a full reload so every cached query is dropped with the old token.
  window.location.reload();
}

function signOut(account?: AccountEntry) {
  const target = account ?? { userId: userId.value, current: true };
  MoghAuth.LOGIN_TOKENS.remove(target.userId);
  if (target.current) {
    window.location.replace("/login");
    return;
  }
  refreshAccounts();
  toast(t("user.signedOut", { name: target.username }), "info");
}

function addAccount() {
  open.value = false;
  router.push("/login?add=true");
}

function goProfile() {
  open.value = false;
  router.push("/profile");
}

/* Resolve other accounts' names lazily: one lookup per stored user id. */
const ids = computed(() => {
  const tokens = MoghAuth.LOGIN_TOKENS;
  const currentId = userId.value;
  return tokens
    .accounts()
    .map(({ user_id }) => user_id)
    .filter((id) => id && id !== currentId);
});

/**
 * Assign an answer to `usernames` through a fresh `Map`: a plain `set` on
 * the same Map would not trip the ref's `watch`.
 */
function setUsername(id: string, username: string) {
  const next = new Map(usernames.value);
  next.set(id, username);
  usernames.value = next;
}

async function resolveUsername(id: string) {
  if (!id || requested.has(id)) return;
  requested.add(id);
  try {
    const { username } = await komodoClient().read("GetUsername", {
      user_id: id,
    });
    if (username) setUsername(id, username);
  } catch {
    // The id stays shown until a later refresh asks again.
    requested.delete(id);
  }
}

watch(
  ids,
  (nextIds) => {
    for (const id of nextIds) void resolveUsername(id);
  },
  { immediate: true },
);

watch(usernames, (resolved) => {
  if (resolved.size === 0) return;
  accounts.value = accounts.value.map((account) => {
    if (account.current) return account;
    const username = resolved.get(account.userId);
    return username ? { ...account, username } : account;
  });
});
</script>

<template>
  <div ref="root" class="topbar-menu">
    <button
      class="avatar-btn"
      type="button"
      :aria-label="t('user.menu')"
      :aria-expanded="open"
      :title="user?.username ?? t('user.menu')"
      @click="open = !open"
    >
      <span class="avatar">{{ initials }}</span>
    </button>

    <Transition name="dropdown-pop">
      <div v-if="open" class="topbar-pop is-narrow" role="menu">
        <div class="topbar-pop-head">
          <span class="grow truncate">{{ user?.username ?? t("user.signedOutLabel") }}</span>
          <span v-if="user?.admin" class="pill sm accent">{{ t("user.admin") }}</span>
        </div>

        <div v-if="accounts.length > 1" class="topbar-pop-body thin-scroll">
          <div class="dd-label">{{ t("user.accounts") }}</div>
          <button
            v-for="account in accounts"
            :key="account.userId"
            class="dd-item"
            type="button"
            :disabled="account.current"
            @click="switchTo(account)"
          >
            <svg
              v-if="account.current"
              class="icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m20 6-11 11-5-5" />
            </svg>
            <span v-else class="account-dot" aria-hidden="true" />
            <span class="grow truncate">{{ account.username }}</span>
          </button>
          <hr class="dd-sep" />
        </div>

        <div class="topbar-pop-body">
          <button class="dd-item" type="button" role="menuitem" @click="goProfile">
            <svg
              class="icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21a8 8 0 0 1 16 0" />
            </svg>
            {{ t("user.profile") }}
          </button>

          <button class="dd-item" type="button" role="menuitem" @click="addAccount">
            <svg
              class="icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
            </svg>
            {{ t("user.addAccount") }}
          </button>

          <hr class="dd-sep" />

          <button
            class="dd-item danger"
            type="button"
            role="menuitem"
            @click="signOut()"
          >
            <svg
              class="icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            {{ t("user.signOut") }}
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.avatar-btn {
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  cursor: pointer;
}

.avatar-btn:hover {
  background: var(--hover);
}

.avatar {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: var(--radius-sm);
  background: var(--accent);
  color: #fff;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
}

.account-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1px solid var(--border-strong);
  flex: none;
}
</style>
