import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";

import autoresearchExtension from "../extensions/pi-autoresearch/index.ts";
import { reconstructJsonlState } from "../extensions/pi-autoresearch/jsonl.ts";

const units = {
  latencyµs: "µs",
  latency_ms: "ms",
  elapsed_s: "s",
  elapsed_sec: "s",
  size_kb: "kb",
  size_mb: "mb",
  // near misses stay unitless
  seconds: "",
  latency_us: "",
  latency_MS: "",
  latency_ms_extra: "",
};
const metrics = Object.fromEntries(Object.keys(units).map((name, i) => [name, i + 1]));
const expected = Object.entries(units).map(([name, unit]) => ({ name, unit }));

test("a metric gets the same unit when logged live and when rebuilt from the log", async (t) => {
  const cwd = fs.mkdtempSync(path.join(tmpdir(), "pi-metric-units-"));
  const previousAgentDir = process.env.PI_CODING_AGENT_DIR;
  process.env.PI_CODING_AGENT_DIR = cwd;
  t.after(() => {
    if (previousAgentDir === undefined) delete process.env.PI_CODING_AGENT_DIR;
    else process.env.PI_CODING_AGENT_DIR = previousAgentDir;
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  const tools = new Map();
  autoresearchExtension({
    on() {},
    registerCommand() {},
    registerShortcut() {},
    registerTool(tool) { tools.set(tool.name, tool); },
    sendUserMessage() {},
    async exec() { return { code: 0, stdout: "", stderr: "" }; },
  });
  const logged = await tools.get("log_experiment").execute(
    "first",
    { commit: "abcdef0123", metric: 1, metrics, status: "keep", description: "synthetic" },
    undefined,
    undefined,
    { cwd, hasUI: false, sessionManager: { getSessionId: () => "synthetic" } },
  );
  const log = fs.readFileSync(path.join(cwd, ".auto", "log.jsonl"), "utf8");

  assert.deepEqual(logged.details.state.secondaryMetrics, expected);
  assert.deepEqual(reconstructJsonlState(log).secondaryMetrics, expected);
});
