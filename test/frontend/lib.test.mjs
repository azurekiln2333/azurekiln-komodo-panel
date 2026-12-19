// Unit tests of the panel's pure lib modules. They load the TypeScript
// sources' logic through small hand-copied harnesses? No: the modules
// are TypeScript, and `node --test` can only import JavaScript, so each
// module is exercised through `node --experimental-strip-types` (Node
// 22.18+ / 24 default), which the panel's Node 24 runtime provides.

import test from "node:test";
import assert from "node:assert/strict";

import {
  RESOURCE_TARGETS,
  isResourceType,
  resourceTypeOfPath,
  resourceTypeParam,
  operationsOf,
  alertTypesOf,
  usableResourcePath,
  SIDEBAR_RESOURCES,
  SETTINGS_RESOURCES,
  OPERATION_TARGETS,
  ALERT_TYPE_TARGETS,
} from "../../web/src/lib/targets.ts";

import {
  fmtVersion,
  fmtResourceType,
  fmtContainerState,
  fmtPortMount,
  fmtBytes,
  fmtPercent,
  fmtDuration,
} from "../../web/src/lib/formatting.ts";

import { usagePercent, usageRemaining, usageBand } from "../../web/src/lib/stats.ts";

import {
  STAT_TYPE_ORDER,
  statValue,
  statUnit,
  historicalRefetchMs,
  fmtChartTime,
} from "../../web/src/lib/stat-charts.ts";

import {
  fmtDeploymentImage,
  extractRegistryDomain,
  imageTag,
} from "../../web/src/lib/docker-image.ts";

import {
  SOCKET_INVALIDATE_INTERVAL_MS,
  coalescedInvalidator,
  updateListItemChanged,
} from "../../web/src/lib/socket-batching.ts";

import {
  resourceGetKey,
  NO_GRANT,
  seeLevel,
  askedAgain,
  mustAskAgain,
  configEditable,
} from "../../web/src/lib/config-access.ts";

import {
  API_KEY_EXPIRY_DAYS,
  ONBOARDING_KEY_EXPIRY_DAYS,
  expiryLabel,
  expiresAt,
  fmtExpiry,
  isExpired,
} from "../../web/src/lib/expiry.ts";

// ============== targets ==============

test("RESOURCE_TARGETS lists every resource type, System excluded", () => {
  assert.deepEqual([...RESOURCE_TARGETS], [
    "Server",
    "Swarm",
    "Stack",
    "Deployment",
    "Build",
    "Repo",
    "Procedure",
    "Action",
    "Builder",
    "Alerter",
    "ResourceSync",
  ]);
  assert.equal(RESOURCE_TARGETS.length, 11);
  for (const type of RESOURCE_TARGETS) {
    assert.ok(isResourceType(type), `${type} is a resource type`);
  }
  assert.equal(isResourceType("System"), false);
  assert.equal(isResourceType(undefined), false);
  assert.equal(isResourceType("Setting"), false);
});

test("SIDEBAR_RESOURCES is every resource; SETTINGS_RESOURCES the configured ones", () => {
  assert.deepEqual([...SIDEBAR_RESOURCES], [...RESOURCE_TARGETS]);
  assert.deepEqual([...SETTINGS_RESOURCES], ["Builder", "Alerter"]);
});

test("resourceTypeOfPath reads the url segment", () => {
  assert.equal(resourceTypeOfPath("servers"), "Server");
  assert.equal(resourceTypeOfPath("resource-syncs"), "ResourceSync");
  assert.equal(resourceTypeOfPath("swarms"), "Swarm");
  assert.equal(resourceTypeOfPath("login-providers"), undefined);
  assert.equal(resourceTypeOfPath(undefined), undefined);
  assert.equal(resourceTypeOfPath("settings"), undefined);
});

test("usableResourcePath round trips resourceTypeOfPath", () => {
  for (const type of RESOURCE_TARGETS) {
    assert.equal(resourceTypeOfPath(usableResourcePath(type)), type);
  }
  assert.equal(usableResourcePath("ResourceSync"), "resource-syncs");
  assert.equal(usableResourcePath("Server"), "servers");
});

test("resourceTypeParam accepts only resource types", () => {
  const params = new URLSearchParams("type=Stack");
  assert.equal(resourceTypeParam(params), "Stack");
  assert.equal(resourceTypeParam(new URLSearchParams("type=System")), undefined);
  assert.equal(resourceTypeParam(new URLSearchParams("")), undefined);
  assert.equal(
    resourceTypeParam(new URLSearchParams("type=nonsense")),
    undefined,
  );
});

test("OPERATION_TARGETS places every Operation under its target", () => {
  const keys = Object.keys(OPERATION_TARGETS);
  assert.ok(keys.includes("None"));
  assert.equal(OPERATION_TARGETS.None, "System");
  assert.equal(OPERATION_TARGETS.CreateStack, "Stack");
  assert.equal(OPERATION_TARGETS.RunBuild, "Build");
  assert.equal(OPERATION_TARGETS.SendAlert, "System");
  assert.equal(OPERATION_TARGETS.CreateVariable, "System");
  // No operation lists a target outside the union.
  for (const [operation, target] of Object.entries(OPERATION_TARGETS)) {
    assert.ok(
      target === "System" || RESOURCE_TARGETS.includes(target),
      `${operation} -> ${target}`,
    );
  }
});

test("operationsOf filters by target, never returning None", () => {
  const stackOps = operationsOf("Stack");
  assert.ok(stackOps.length > 0);
  for (const operation of stackOps) {
    assert.equal(OPERATION_TARGETS[operation], "Stack");
  }
  assert.ok(!stackOps.includes("None"));
  assert.equal(operationsOf("Builder").includes("CreateBuilder"), true);
  // Every operation without a type.
  assert.equal(operationsOf(undefined).length, Object.keys(OPERATION_TARGETS).length - 1);
  assert.equal(operationsOf("System").includes("SendAlert"), true);
});

test("ALERT_TYPE_TARGETS maps alert types to their targets", () => {
  assert.deepEqual(ALERT_TYPE_TARGETS.None, []);
  assert.deepEqual(ALERT_TYPE_TARGETS.Test, ["Alerter"]);
  assert.deepEqual(ALERT_TYPE_TARGETS.ScheduleRun, ["Action", "Procedure"]);
  assert.deepEqual(ALERT_TYPE_TARGETS.Custom, ["System"]);
  assert.deepEqual(ALERT_TYPE_TARGETS.ServerCpu, ["Server"]);
});

test("alertTypesOf filters by target, never returning None", () => {
  const serverAlerts = alertTypesOf("Server");
  assert.deepEqual(serverAlerts, [
    "ServerVersionMismatch",
    "ServerUnreachable",
    "ServerDockerUnavailable",
    "ServerCpu",
    "ServerMem",
    "ServerDisk",
  ]);
  assert.ok(alertTypesOf("Action").includes("ScheduleRun"));
  assert.ok(!alertTypesOf(undefined).includes("None"));
  assert.equal(alertTypesOf("Builder").length, 0);
});

// ============== formatting ==============

test("fmtVersion", () => {
  assert.equal(fmtVersion(undefined), "...");
  assert.equal(fmtVersion({ major: 0, minor: 0, patch: 0 }), "Latest");
  assert.equal(fmtVersion({ major: 2, minor: 4, patch: 0 }), "v2.4.0");
});

test("fmtResourceType names Resource Sync apart", () => {
  assert.equal(fmtResourceType("ResourceSync"), "Resource Sync");
  assert.equal(fmtResourceType("Stack"), "Stack");
});

test("fmtContainerState adds the healthcheck status", () => {
  assert.equal(fmtContainerState("running", "healthy"), "running");
  assert.equal(fmtContainerState("running", "unhealthy"), "running (unhealthy)");
  assert.equal(fmtContainerState("exited", "unhealthy"), "exited");
  assert.equal(fmtContainerState(undefined, "unhealthy"), "running (unhealthy)");
});

test("fmtPortMount", () => {
  assert.equal(
    fmtPortMount({ IP: "0.0.0.0", PublicPort: 3000, PrivatePort: 3000, Type: "tcp" }),
    "0.0.0.0:3000:3000/tcp",
  );
  assert.equal(fmtPortMount({ PublicPort: undefined, PrivatePort: 80 }), "NONE:80");
});

test("fmtBytes / fmtPercent / fmtDuration", () => {
  assert.equal(fmtBytes(0), "0 B");
  assert.equal(fmtBytes(1024), "1.0 KB");
  assert.equal(fmtBytes(1536), "1.5 KB");
  assert.equal(fmtBytes(1024 ** 3), "1.0 GB");
  assert.equal(fmtBytes(undefined), "0 B");
  assert.equal(fmtPercent(12.34), "12.3%");
  assert.equal(fmtPercent(undefined), "-");
  assert.equal(fmtDuration(3_000), "3s");
  assert.equal(fmtDuration(192_000), "3m 12s");
  assert.equal(fmtDuration(3_720_000), "1h 2m");
  assert.equal(fmtDuration(undefined), "-");
});

// ============== stats ==============

test("usagePercent", () => {
  assert.equal(usagePercent(50, 200), 25);
  assert.equal(usagePercent(undefined, 100), 0);
  assert.equal(usagePercent(50, undefined), undefined);
  assert.equal(usagePercent(50, 0), undefined);
});

test("usageRemaining never goes negative", () => {
  assert.equal(usageRemaining(100, 40), 60);
  assert.equal(usageRemaining(100, 140), 0);
  assert.equal(usageRemaining(undefined, 40), undefined);
});

test("usageBand", () => {
  assert.equal(usageBand(10), "ok");
  assert.equal(usageBand(70), "warn");
  assert.equal(usageBand(90), "crit");
  assert.equal(usageBand(undefined), "none");
});

// ============== stat-charts ==============

test("STAT_TYPE_ORDER lists the six charts", () => {
  assert.deepEqual(STAT_TYPE_ORDER, [
    "Load Average",
    "Cpu",
    "Memory",
    "Disk",
    "Network Ingress",
    "Network Egress",
  ]);
});

const record = {
  cpu_perc: 12.5,
  mem_total_gb: 16,
  mem_used_gb: 4,
  disk_total_gb: 100,
  disk_used_gb: 25,
  network_ingress_bytes: 1000,
  network_egress_bytes: 2000,
  load_average: { one: 0.5, five: 0.4, fifteen: 0.3 },
};

test("statValue plots percentages, bytes and load", () => {
  assert.equal(statValue(record, "Cpu"), 12.5);
  assert.equal(statValue(record, "Memory"), 25);
  assert.equal(statValue(record, "Disk"), 25);
  assert.equal(statValue(record, "Network Ingress"), 1000);
  assert.equal(statValue(record, "Network Egress"), 2000);
  assert.equal(statValue(record, "Load Average"), 0.5);
});

test("statValue never plots NaN for a zero total", () => {
  const empty = { ...record, mem_total_gb: 0, disk_total_gb: 0 };
  assert.equal(statValue(empty, "Memory"), 0);
  assert.equal(statValue(empty, "Disk"), 0);
  assert.ok(Number.isFinite(statValue(empty, "Memory")));
});

test("statUnit", () => {
  assert.equal(statUnit("Cpu"), "percent");
  assert.equal(statUnit("Memory"), "percent");
  assert.equal(statUnit("Disk"), "percent");
  assert.equal(statUnit("Network Ingress"), "bytes");
  assert.equal(statUnit("Network Egress"), "bytes");
  assert.equal(statUnit("Load Average"), "load");
});

test("historicalRefetchMs", () => {
  assert.equal(historicalRefetchMs("5-sec"), 5_000);
  assert.equal(historicalRefetchMs("15-sec"), 10_000);
  assert.equal(historicalRefetchMs("1-hr"), 15_000);
  assert.equal(historicalRefetchMs("1-day"), 15_000);
});

test("fmtChartTime gives the time of day for short spans", () => {
  const ts = Date.UTC(2026, 11, 19, 10, 30);
  const short = fmtChartTime(ts, 60 * 60 * 1000);
  const long = fmtChartTime(ts, 6 * 60 * 60 * 1000);
  assert.match(short, /^\d{1,2}:\d{2}/);
  assert.match(long, /\d{1,2}:\d{2}/);
  assert.notEqual(short, long);
});

// ============== docker-image ==============

test("fmtDeploymentImage keeps a registry port out of the tag", () => {
  assert.equal(
    fmtDeploymentImage("registry.local:5000/app:1.2", undefined),
    "registry.local:5000/app:1.2",
  );
  assert.equal(
    fmtDeploymentImage("registry.local:5000/app:1.2", undefined, false),
    "registry.local:5000/app",
  );
});

test("fmtDeploymentImage strips the digest", () => {
  assert.equal(
    fmtDeploymentImage("ghcr.io/org/app:1.0@sha256:abc", undefined),
    "ghcr.io/org/app:1.0",
  );
});

test("fmtDeploymentImage falls back to the configured image for an id", () => {
  const id = "sha256:0123456789abcdef0123";
  assert.equal(fmtDeploymentImage(id, "ghcr.io/org/app:1.0"), "ghcr.io/org/app:1.0");
  assert.equal(
    fmtDeploymentImage(id, ""),
    "sha256:0123456789ab",
  );
  assert.equal(fmtDeploymentImage(undefined, "ghcr.io/org/app:1.0"), "ghcr.io/org/app:1.0");
  assert.equal(fmtDeploymentImage(undefined, undefined), undefined);
});

test("extractRegistryDomain / imageTag", () => {
  assert.equal(extractRegistryDomain("ghcr.io/org/app"), "ghcr.io");
  assert.equal(extractRegistryDomain("org/app"), "docker.io");
  assert.equal(extractRegistryDomain(""), "docker.io");
  assert.equal(imageTag("app:1.2"), "1.2");
  assert.equal(imageTag("registry:5000/app"), undefined);
  assert.equal(imageTag(undefined), undefined);
});

// ============== socket-batching ==============

test("SOCKET_INVALIDATE_INTERVAL_MS is half a second", () => {
  assert.equal(SOCKET_INVALIDATE_INTERVAL_MS, 500);
});

test("coalescedInvalidator invalidates each key once per flush", async () => {
  const calls = [];
  const invalidate = coalescedInvalidator(
    { invalidateQueries: (...keys) => calls.push(keys) },
    10,
  );
  invalidate(["ListStacks"], ["ListStacks"], ["ListServers"]);
  assert.equal(calls.length, 0, "nothing flushed synchronously");
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(calls.length, 1, "one flush for the burst");
  const flushed = calls[0].map((key) => JSON.stringify(key));
  assert.equal(flushed.length, 2, "each key once");
  assert.ok(flushed.includes('["ListStacks"]'));
  assert.ok(flushed.includes('["ListServers"]'));
});

test("coalescedInvalidator flushes again after the interval", async () => {
  const calls = [];
  const invalidate = coalescedInvalidator(
    { invalidateQueries: (...keys) => calls.push(keys) },
    10,
  );
  invalidate(["A"]);
  await new Promise((resolve) => setTimeout(resolve, 40));
  invalidate(["B"]);
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], [["A"]]);
  assert.deepEqual(calls[1], [["B"]]);
});

test("updateListItemChanged reports only real list changes", () => {
  const seen = new Map();
  const update = {
    id: "u1",
    status: "InProgress",
    success: true,
    version: undefined,
    other_data: undefined,
  };
  assert.equal(updateListItemChanged(seen, update), true, "first message");
  assert.equal(updateListItemChanged(seen, update), false, "log line only");
  assert.equal(
    updateListItemChanged(seen, { ...update, other_data: "stage 2" }),
    true,
    "other data changed",
  );
  assert.equal(
    updateListItemChanged(seen, { ...update, status: "Complete" }),
    true,
    "completed",
  );
  assert.equal(seen.has("u1"), false, "a complete update is forgotten");
});

// ============== config-access ==============

test("resourceGetKey matches useRead's key", () => {
  assert.deepEqual(resourceGetKey("Stack", "abc"), ["GetStack", { stack: "abc" }]);
  assert.deepEqual(resourceGetKey("ResourceSync", "abc"), [
    "GetResourceSync",
    { sync: "abc" },
  ]);
  assert.deepEqual(resourceGetKey("Server", "abc"), ["GetServer", { server: "abc" }]);
});

test("seeLevel records a grant made while the page is open", () => {
  // The page loads read only.
  let state = seeLevel(NO_GRANT, "Read");
  assert.deepEqual(state, { level: "Read", granted: false });
  // Write granted later: a grant, the Get must be asked again.
  state = seeLevel(state, "Write");
  assert.equal(state.granted, true);
  assert.equal(mustAskAgain(state), true);
});

test("seeLevel ignores the first level known", () => {
  const state = seeLevel(NO_GRANT, "Write");
  assert.deepEqual(state, { level: "Write", granted: false });
  assert.equal(mustAskAgain(state), false);
});

test("askedAgain / configEditable gate the editors until the refetch lands", () => {
  const granted = seeLevel(seeLevel(NO_GRANT, "Read"), "Write");
  assert.equal(configEditable(true, granted, 3), false, "before asking again");
  const asked = askedAgain(granted, 3);
  assert.equal(asked.askedAt, 3);
  assert.equal(mustAskAgain(asked), false);
  assert.equal(configEditable(true, asked, 3), false, "the old answer");
  assert.equal(configEditable(true, asked, 4), true, "the answer asked after");
});

test("configEditable without Write is always false", () => {
  const granted = askedAgain(seeLevel(seeLevel(NO_GRANT, "Read"), "Write"), 1);
  assert.equal(configEditable(false, granted, 99), false);
  assert.equal(configEditable(true, NO_GRANT, 0), true);
});

// ============== expiry ==============

test("expiry options are days ending with never", () => {
  assert.deepEqual(API_KEY_EXPIRY_DAYS, [90, 180, 365, null]);
  assert.deepEqual(ONBOARDING_KEY_EXPIRY_DAYS, [1, 7, 30, null]);
});

test("expiryLabel", () => {
  assert.equal(expiryLabel(null), "Never");
  assert.equal(expiryLabel(1), "1 day");
  assert.equal(expiryLabel(7), "7 days");
  assert.equal(expiryLabel(365), "1 year");
  assert.equal(expiryLabel(730), "2 years");
  assert.equal(expiryLabel(90), "90 days");
});

test("expiresAt", () => {
  const now = 1_000_000;
  assert.equal(expiresAt(null, now), 0);
  assert.equal(expiresAt(1, now), now + 86_400_000);
});

test("fmtExpiry / isExpired", () => {
  assert.equal(fmtExpiry(0), "Never");
  assert.equal(fmtExpiry(undefined), "Never");
  assert.equal(isExpired(0), false);
  assert.equal(isExpired(undefined), false);
  assert.equal(isExpired(1_000, 2_000), true);
  assert.equal(isExpired(3_000, 2_000), false);
});
