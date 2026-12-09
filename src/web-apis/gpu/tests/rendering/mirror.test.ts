import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { GpuKind, GpuOp } from "#src/web-apis/gpu/core/opcodes.js";

function variants({ file, name }: { file: string; name: string }) {
  const text = readFileSync(new URL(`../../../../../native/crates/gpu-addon/src/${file}`, import.meta.url), "utf8");
  const body = text.split(`enum ${name} {`)[1]?.split("}")[0] ?? "";
  return [...body.matchAll(/^\s*(?<variant>[A-Za-z]+),/gmu)].map(match => match.groups?.["variant"] ?? "");
}

function numbered(set: Record<string, number>) {
  return Object.keys(set).map(key => key.replaceAll("_", "").toLowerCase());
}

test("the addon numbers the commands and the kinds as this side does", () => {
  const commands = variants({
    file: "commands.rs",
    name: "Opcode"
  });
  const kinds = variants({
    file: "create.rs",
    name: "Kind"
  });
  assert.deepEqual(
    commands.map(name => name.toLowerCase()),
    numbered(GpuOp)
  );
  assert.deepEqual(
    kinds.map(name => name.toLowerCase()),
    numbered(GpuKind)
  );
  assert.deepEqual(
    Object.values(GpuOp),
    commands.map((_, index) => index)
  );
});
