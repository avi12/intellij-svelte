import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";

import { assertProtocolPair, HOST_TEMPLATE } from "#src/pipeline/host/host-project.js";

describe("the protocol pair", () => {
  const template = mkdtempSync(path.join(tmpdir(), "host-"));
  after(() =>
    rmSync(template, {
      recursive: true,
      force: true
    })
  );

  it("accepts the host the package ships and refuses one of another version", () => {
    assertProtocolPair(HOST_TEMPLATE);
    const wire = path.join(template, "src/main/kotlin/com/avi12/intellijsvelte/wire");
    mkdirSync(wire, { recursive: true });
    writeFileSync(path.join(wire, "MessageType.kt"), "const val PROTOCOL_VERSION = 1\n");
    assert.throws(() => assertProtocolPair(template), /protocol version 1.*bun run build/su);
  });
});
