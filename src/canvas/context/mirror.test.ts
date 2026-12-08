import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { CANVAS_OP_NAMES } from "./opcodes.ts";

const HOST = new URL(
  "../../../host/src/main/kotlin/com/avi12/intellijsvelte/ui/widgets/canvas/commands/CanvasOp.kt",
  import.meta.url
);

test("the host numbers the drawing commands as the plugin does", () => {
  const body = readFileSync(HOST, "utf8").split("enum class CanvasOp {")[1] ?? "";
  assert.deepEqual(
    [...body.matchAll(/^ {2}([A-Z_]+)[,;]?\r?$/gmu)].map(([, name]) => name),
    [...CANVAS_OP_NAMES]
  );
});
