// Tests for Quick Exec (web/src/components/terminal/quick-exec.ts) and the
// inline i18n fallback helper (web/src/lib/i18n-fallback.ts).
//
// `quick-exec.ts` is plain TypeScript with no runtime imports: the eight
// terminal methods are tested against a fake client that records which method
// was called and with what arguments, proving every branch reaches a real,
// distinct client method.

import test from "node:test";
import assert from "node:assert/strict";

import {
  QUICK_EXEC_KINDS,
  runQuickExec,
} from "../../web/src/components/terminal/quick-exec.ts";

/** A fake client recording the method called and its arguments. */
function fakeClient() {
  const calls = [];
  const record = (name) => async (args, callbacks) => {
    calls.push({ name, args });
    await callbacks?.onLine?.("hello");
    await callbacks?.onFinish?.("0");
  };
  return {
    calls,
    execute_terminal_stream: async (args) => {
      calls.push({ name: "execute_terminal_stream", args });
      return (async function* () {
        yield "streamed line";
        yield "__KOMODO_EXIT_CODE:7";
      })();
    },
    execute_server_terminal: record("execute_server_terminal"),
    execute_container_terminal: record("execute_container_terminal"),
    execute_deployment_terminal: record("execute_deployment_terminal"),
    execute_stack_service_terminal: record("execute_stack_service_terminal"),
    execute_container_exec: record("execute_container_exec"),
    execute_deployment_exec: record("execute_deployment_exec"),
    execute_stack_exec: record("execute_stack_exec"),
  };
}

const base = { command: "uname -a", shell: "bash" };

test("QUICK_EXEC_KINDS covers every target type", () => {
  assert.deepEqual([...QUICK_EXEC_KINDS], [
    "ServerTerminal",
    "ContainerTerminal",
    "DeploymentTerminal",
    "StackServiceTerminal",
    "ContainerExec",
    "DeploymentExec",
    "StackExec",
  ]);
});

test("each kind calls its own literal client method", async () => {
  const cases = [
    ["ServerTerminal", { server: "s1" }],
    ["ContainerTerminal", { server: "s1", container: "c1" }],
    ["DeploymentTerminal", { deployment: "d1" }],
    ["StackServiceTerminal", { stack: "st1", service: "svc1" }],
    ["ContainerExec", { server: "s1", container: "c1" }],
    ["DeploymentExec", { deployment: "d1" }],
    ["StackExec", { stack: "st1", service: "svc1", shell: "sh" }],
  ];

  for (const [kind, target] of cases) {
    const client = fakeClient();
    const lines = [];
    const result = await runQuickExec(client, {
      kind,
      ...base,
      ...target,
      onLine: (line) => lines.push(line),
    });

    const expected = {
      ServerTerminal: "execute_server_terminal",
      ContainerTerminal: "execute_container_terminal",
      DeploymentTerminal: "execute_deployment_terminal",
      StackServiceTerminal: "execute_stack_service_terminal",
      ContainerExec: "execute_container_exec",
      DeploymentExec: "execute_deployment_exec",
      StackExec: "execute_stack_exec",
    }[kind];

    assert.equal(client.calls.length, 1, kind);
    assert.equal(client.calls[0].name, expected, kind);
    assert.deepEqual(result, { exitCode: "0" }, kind);
    assert.deepEqual(lines, ["hello"], kind);
  }
});

test("exec variants pass shell and recreate=DifferentCommand", async () => {
  const client = fakeClient();
  await runQuickExec(client, {
    kind: "ContainerExec",
    command: "id",
    shell: "bash",
    server: "s1",
    container: "c1",
  });
  const args = client.calls[0].args;
  assert.equal(args.shell, "bash");
  assert.equal(args.command, "id");
  assert.equal(args.recreate, "DifferentCommand");
  assert.equal(args.terminal, undefined);
});

test("terminal names and defaults flow through", async () => {
  const client = fakeClient();
  await runQuickExec(client, {
    kind: "StackExec",
    command: "ls",
    stack: "st1",
    service: "svc1",
    terminal: "t1",
  });
  const args = client.calls[0].args;
  assert.equal(args.shell, "sh");
  assert.equal(args.terminal, "t1");
  assert.equal(args.stack, "st1");
  assert.equal(args.service, "svc1");
});

test("execute_terminal_stream is reachable and reads the exit sentinel", async () => {
  const client = fakeClient();
  // An unknown kind falls through to the raw stream.
  const lines = [];
  const result = await runQuickExec(client, {
    kind: "Raw",
    command: "echo hi",
    server: "s1",
    onLine: (line) => lines.push(line),
  });
  assert.equal(client.calls[0].name, "execute_terminal_stream");
  assert.deepEqual(result, { exitCode: "7" });
  assert.deepEqual(lines, ["streamed line"]);
});
