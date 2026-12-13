import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { MessageType } from "./names/message-type.ts";
import { HOST_STATES, Part } from "./names/parts.ts";

const KOTLIN_ROOT = new URL("../../host/src/main/kotlin/com/avi12/intellijsvelte/", import.meta.url);
const REPOSITORY_ROOT = new URL("../../", import.meta.url);

// The scaffold test runs these in a copy of the sources, which holds no Rust workspace to run the generator from
const HAS_GENERATOR = existsSync(new URL("Cargo.toml", REPOSITORY_ROOT));

test(
  "the generated Kotlin names are what the TypeScript names give (bun run gen:wire)",
  { skip: !HAS_GENERATOR },
  () => {
    const { status, stderr } = spawnSync("cargo", ["run", "--quiet", "-p", "codegen", "--", "wire", "--check"], {
      cwd: REPOSITORY_ROOT,
      encoding: "utf8"
    });
    assert.equal(status, 0, stderr);
  }
);

test("every message type is named by one area only", () => {
  const values = Object.values(MessageType);
  assert.equal(new Set(values).size, values.length);
});

test("every part and host state of the style engine is in the Kotlin host, spelled the same, and the reverse", () => {
  const text = readFileSync(new URL("ui/style/Appearance.kt", KOTLIN_ROOT), "utf8");
  const start = text.indexOf("enum class Part(");
  const body = text.slice(start, text.indexOf("\n}", start));
  assert.deepEqual(
    new Set([...body.matchAll(/\("([\w-]+)"\)/gu)].map(([, name]) => name)),
    new Set(Object.values(Part))
  );
  const states = readFileSync(new URL("ui/paint/HostStates.kt", KOTLIN_ROOT), "utf8");
  const statesStart = states.indexOf("enum class HostState(");
  const statesBody = states.slice(statesStart, states.indexOf("\n}", statesStart));
  assert.deepEqual(new Set([...statesBody.matchAll(/\("([\w-]+)"\)/gu)].map(([, name]) => name)), new Set(HOST_STATES));
});

test(
  "the Kotlin media signatures are what the Rust sniffer's table gives (bun run gen:sniff)",
  { skip: !HAS_GENERATOR },
  () => {
    const { status, stderr } = spawnSync("cargo", ["run", "--quiet", "-p", "codegen", "--", "sniff", "--check"], {
      cwd: REPOSITORY_ROOT,
      encoding: "utf8"
    });
    assert.equal(status, 0, stderr);
  }
);
