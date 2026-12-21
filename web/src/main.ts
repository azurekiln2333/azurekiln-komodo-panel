/**
 * The SPA entry point.
 *
 * Boot order matters for a flash free first paint:
 *   1. the stylesheet is imported first so the shell never renders unstyled
 *   2. stale drafts / view keys from an earlier build are dropped, so a
 *      renamed or removed page cannot restore a broken preference
 *   3. the app mounts; `App.vue` renders `BootScreen` until the `?token=`
 *      redemption and the first `GetUser` have settled
 *
 * Nothing here awaits: a slow or broken localStorage must never delay the
 * first paint, hence the `try/catch` around the cleanups.
 */

import { createApp } from "vue";

import App from "@/App.vue";
import router from "@/router.ts";
import "@azurekiln/webui/layered.css";
import "@azurekiln/webui/console.layered.css";
import "@azurekiln/webui/icons.layered.css";
import "@/styles/index.css";
import { clearLocalDrafts } from "@/lib/drafts.ts";
import { clearStaleViewKeys } from "@/lib/tabs.ts";

/**
 * Drop preferences and drafts which belong to another user or an earlier
 * layout, before any component can read them.
 *
 * `unscopedOnly` keeps the per-user drafts: those are keyed by user id, so
 * they cannot leak between accounts, and dropping them would throw away
 * unsaved work on every reload.
 */
function cleanupStoredState() {
  try {
    clearLocalDrafts({ unscopedOnly: true });
  } catch (error) {
    console.warn("[boot] failed to clear unscoped drafts", error);
  }
  try {
    clearStaleViewKeys(localStorage);
  } catch (error) {
    console.warn("[boot] failed to clear stale view keys", error);
  }
}

cleanupStoredState();

const app = createApp(App);
app.use(router);

app.config.errorHandler = (error, _instance, info) => {
  console.error(`[vue] ${info}`, error);
};

app.mount("#app");
