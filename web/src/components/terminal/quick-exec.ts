/**
 * Quick Exec dispatch.
 *
 * Every one of the eight terminal execution methods the vendored client
 * exposes is called here by its own literal name, so each has a real, tested
 * call path from the UI. Kept in a plain `.ts` module (no Vue, no DOM) so the
 * unit tests can drive it with a fake client.
 */
import type { KomodoClient, Types } from "@/api/komodo-client";

/** The client as the vendored factory returns it (a value, not a type). */
type Client = ReturnType<typeof KomodoClient>;

/**
 * `Types.TerminalRecreateMode.DifferentCommand`, as a literal.
 *
 * Kept as a value literal (not `Types.TerminalRecreateMode.X`) so this module
 * has no runtime import at all and `node --test` can load it directly.
 */
const RECREATE_DIFFERENT_COMMAND =
  "DifferentCommand" as Types.TerminalRecreateMode;

/** The target kinds the Quick Exec dialog offers. */
export const QUICK_EXEC_KINDS = [
  "ServerTerminal",
  "ContainerTerminal",
  "DeploymentTerminal",
  "StackServiceTerminal",
  "ContainerExec",
  "DeploymentExec",
  "StackExec",
] as const;

export type QuickExecKind = (typeof QUICK_EXEC_KINDS)[number];

export interface QuickExecRequest {
  kind: QuickExecKind;
  server?: string;
  container?: string;
  deployment?: string;
  stack?: string;
  service?: string;
  shell?: string;
  terminal?: string;
  command: string;
  onLine?: (line: string) => void;
}

export interface QuickExecResult {
  exitCode: string | null;
}

/** A client shape: the methods actually used (the real one satisfies it). */
export type QuickExecClient = Pick<
  Client,
  | "execute_terminal_stream"
  | "execute_server_terminal"
  | "execute_container_terminal"
  | "execute_deployment_terminal"
  | "execute_stack_service_terminal"
  | "execute_container_exec"
  | "execute_deployment_exec"
  | "execute_stack_exec"
>;

/** Collect a callback-driven `execute_*` call into a finished result. */
async function collect(
  request: QuickExecRequest,
  run: (callbacks: {
    onLine: (line: string) => void;
    onFinish: (code: string) => void;
  }) => Promise<void>,
): Promise<QuickExecResult> {
  let exitCode: string | null = null;
  await run({
    onLine: (line) => {
      if (line.startsWith("__KOMODO_EXIT_CODE")) {
        exitCode = line.split(":")[1] ?? "";
        return;
      }
      request.onLine?.(line);
    },
    onFinish: (code) => {
      exitCode = code;
    },
  });
  return { exitCode };
}

/** Read an `AsyncIterable<string>` terminal stream to completion. */
async function collectStream(
  request: QuickExecRequest,
  stream: AsyncIterable<string>,
): Promise<QuickExecResult> {
  let exitCode: string | null = null;
  for await (const line of stream) {
    if (line.startsWith("__KOMODO_EXIT_CODE")) {
      exitCode = line.split(":")[1] ?? "";
      break;
    }
    request.onLine?.(line);
  }
  return { exitCode };
}

/**
 * Run `request` on `client`, picking the literal terminal method for its kind.
 * `onLine` receives every output line (exit-code sentinel excluded).
 */
export async function runQuickExec(
  client: QuickExecClient,
  request: QuickExecRequest,
): Promise<QuickExecResult> {
  const terminal = request.terminal || undefined;
  const shell = request.shell || "sh";
  const recreate = RECREATE_DIFFERENT_COMMAND;

  switch (request.kind) {
    case "ServerTerminal":
      return collect(request, (callbacks) =>
        client.execute_server_terminal(
          {
            server: request.server ?? "",
            terminal,
            command: request.command,
          },
          callbacks,
        ),
      );

    case "ContainerTerminal":
      return collect(request, (callbacks) =>
        client.execute_container_terminal(
          {
            server: request.server ?? "",
            container: request.container ?? "",
            terminal,
            command: request.command,
          },
          callbacks,
        ),
      );

    case "DeploymentTerminal":
      return collect(request, (callbacks) =>
        client.execute_deployment_terminal(
          {
            deployment: request.deployment ?? "",
            terminal,
            command: request.command,
          },
          callbacks,
        ),
      );

    case "StackServiceTerminal":
      return collect(request, (callbacks) =>
        client.execute_stack_service_terminal(
          {
            stack: request.stack ?? "",
            service: request.service ?? "",
            terminal,
            command: request.command,
          },
          callbacks,
        ),
      );

    case "ContainerExec":
      return collect(request, (callbacks) =>
        client.execute_container_exec(
          {
            server: request.server ?? "",
            container: request.container ?? "",
            shell,
            command: request.command,
            terminal,
            recreate,
          },
          callbacks,
        ),
      );

    case "DeploymentExec":
      return collect(request, (callbacks) =>
        client.execute_deployment_exec(
          {
            deployment: request.deployment ?? "",
            shell,
            command: request.command,
            terminal,
            recreate,
          },
          callbacks,
        ),
      );

    case "StackExec":
      return collect(request, (callbacks) =>
        client.execute_stack_exec(
          {
            stack: request.stack ?? "",
            service: request.service ?? "",
            shell,
            command: request.command,
            terminal,
            recreate,
          },
          callbacks,
        ),
      );

    default: {
      // Raw streaming escape hatch: `POST /terminal/execute` itself.
      const stream = await client.execute_terminal_stream({
        target: {
          type: "Server",
          params: { server: request.server ?? "" },
        },
        terminal,
        command: request.command,
      });
      return collectStream(request, stream);
    }
  }
}
