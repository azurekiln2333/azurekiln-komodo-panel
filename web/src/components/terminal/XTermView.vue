<script setup lang="ts">
/**
 * Interactive xterm.js terminal speaking Komodo's binary WebSocket
 * protocol (`connect_terminal`):
 *
 *   - stdin  : `TextEncoder().encode(data)` followed by postfix `0x01`
 *   - resize : `JSON.stringify({ rows, cols })` followed by postfix `0xff`
 *   - output : text frames are Core notices / exit messages,
 *              binary frames (`ArrayBuffer`) are PTY output
 *
 * Ported 1:1 from `komodo-main/ui/src/components/terminal/xterm.tsx`.
 * The theme follows `useTheme().resolved`, the terminal auto-fits via a
 * ResizeObserver, and the websocket is torn down cleanly on unmount.
 */
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import type { ITheme } from "@xterm/xterm";
import type { TerminalCallbacks } from "@/api/komodo-client";
import { useTheme } from "@/lib/theme";

const props = withDefaults(
  defineProps<{
    makeWs: (callbacks: TerminalCallbacks) => WebSocket | undefined;
    selected: boolean;
    reconnect?: boolean;
    clear?: boolean;
  }>(),
  { reconnect: false, clear: false },
);

const LIGHT_THEME: ITheme = {
  background: "#EDEEEF",
  foreground: "#000000",
  cursor: "#000000",
  selectionBackground: "#C8D9FA",
};

const DARK_THEME: ITheme = {
  background: "#15171B",
  foreground: "#FFFFFF",
  cursor: "#FFFFFF",
  selectionBackground: "#B4BFD6",
};

const host = ref<HTMLDivElement | null>(null);
const { resolved } = useTheme();

type XTerm = import("@xterm/xterm").Terminal;
type FitAddonType = import("@xterm/addon-fit").FitAddon;

let term: XTerm | null = null;
let fit: FitAddonType | null = null;
let ws: WebSocket | null = null;
let resizeObserver: ResizeObserver | null = null;
let wheelInterval: ReturnType<typeof setInterval> | null = null;
let mounted = false;

const encoder = new TextEncoder();

function currentTheme(): ITheme {
  return resolved.value === "dark" ? DARK_THEME : LIGHT_THEME;
}

/** Send a binary frame with the trailing protocol postfix. */
function sendFrame(payload: Uint8Array, postfix: number) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  const buf = new Uint8Array(payload.length + 1);
  buf.set(payload);
  buf[payload.length] = postfix;
  ws.send(buf);
}

function sendStdin(data: string) {
  sendFrame(encoder.encode(data), 0x01); // forward data postfix
}

function sendResize() {
  if (!term) return;
  const json = JSON.stringify({ rows: term.rows, cols: term.cols });
  sendFrame(encoder.encode(json), 0xff); // resize postfix
}

/** Re-fit to the host and tell Core the new geometry. */
function resize(focus = true) {
  if (!term || !fit) return;
  try {
    fit.fit();
  } catch {
    // Hidden / zero-size host: fit throws, ignore until visible.
  }
  sendResize();
  if (focus) term.focus();
}

function onWheel(event: WheelEvent) {
  event.preventDefault();
  // Make touchpad and mouse wheel feel the same.
  const delta = Math.sign(event.deltaY) * Math.sqrt(Math.abs(event.deltaY)) * 20;
  const viewport = (term as unknown as {
    _core?: { viewport?: { _viewportElement?: HTMLDivElement } };
  })?._core?.viewport?._viewportElement;
  if (viewport) viewport.scrollTop += delta;
  return false;
}

function connect() {
  if (!term || !props.selected) return;
  term.clear();

  let debounce = -1;
  const callbacks: TerminalCallbacks = {
    on_login: () => {
      // Logged into the terminal session.
    },
    on_open: () => resize(true),
    on_message: (e: MessageEvent) => {
      // Text frames are Core notices / exit messages; binary are PTY.
      const data =
        typeof e.data === "string"
          ? e.data
          : new Uint8Array(e.data as ArrayBuffer);
      term?.write(data, () => {
        const viewport = (term as unknown as {
          _core?: { viewport?: { _viewportElement?: HTMLDivElement } };
        })?._core?.viewport?._viewportElement;
        if (!viewport) return;
        const scrollToBottom = () => {
          viewport.scrollTop = viewport.scrollHeight - viewport.clientHeight;
        };
        scrollToBottom();
        clearTimeout(debounce);
        debounce = window.setTimeout(scrollToBottom, 500);
      });
    },
    on_close: () => {
      term?.writeln("\r\n\x1b[33m[connection closed]\x1b[0m");
    },
  };

  const next = props.makeWs(callbacks);
  if (!next) return;
  ws = next;
}

function teardownWs() {
  if (ws) {
    const current = ws;
    ws = null;
    current.onclose = null;
    current.onmessage = null;
    current.onopen = null;
    try {
      current.close();
    } catch {
      // Already closed.
    }
  }
}

async function init() {
  if (!host.value) return;
  const [{ Terminal }, { FitAddon }] = await Promise.all([
    import("@xterm/xterm"),
    import("@xterm/addon-fit"),
  ]);
  await import("@xterm/xterm/css/xterm.css");

  // Unmounted while the lazy imports were in flight.
  if (!host.value || !mounted) return;

  fit = new FitAddon();
  term = new Terminal({
    convertEol: false,
    cursorBlink: true,
    cursorStyle: "block",
    fontFamily: "monospace",
    scrollback: 5000,
    scrollOnUserInput: false,
    theme: currentTheme(),
  });
  term.loadAddon(fit);
  term.open(host.value);
  term.onData(sendStdin);
  term.onResize(() => sendResize());
  term.attachCustomWheelEventHandler(onWheel);

  wheelInterval = setInterval(() => {
    const viewport = (term as unknown as {
      _core?: { viewport?: { _viewportElement?: HTMLDivElement } };
    })?._core?.viewport?._viewportElement;
    if (viewport) {
      // Nothing extra to do here: wheel handler mutates directly.
    }
  }, 100);

  resizeObserver = new ResizeObserver(() => {
    if (props.selected) resize(false);
  });
  resizeObserver.observe(host.value);

  resize(true);
  connect();
}

function clearView() {
  term?.clear();
}

watch(
  () => resolved.value,
  (dark) => {
    if (term) term.options.theme = dark === "dark" ? DARK_THEME : LIGHT_THEME;
  },
);

watch(
  () => props.selected,
  (selected) => {
    if (!selected) {
      teardownWs();
      return;
    }
    if (term) resize(true);
    connect();
  },
);

watch(
  () => props.reconnect,
  () => {
    if (!props.selected) return;
    teardownWs();
    connect();
  },
);

watch(
  () => props.clear,
  () => clearView(),
);

watch(
  () => props.makeWs,
  () => {
    if (!props.selected) return;
    teardownWs();
    connect();
  },
);

onMounted(() => {
  mounted = true;
  void init();
});

onBeforeUnmount(() => {
  mounted = false;
  teardownWs();
  resizeObserver?.disconnect();
  resizeObserver = null;
  if (wheelInterval) {
    clearInterval(wheelInterval);
    wheelInterval = null;
  }
  term?.dispose();
  term = null;
  fit = null;
});
</script>

<template>
  <div
    class="ak-terminal-frame"
    :style="{ display: selected ? undefined : 'none' }"
  >
    <div ref="host" class="ak-terminal-host" />
  </div>
</template>
