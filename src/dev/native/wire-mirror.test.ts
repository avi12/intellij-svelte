import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { z } from "zod";

import { NativeMessageType, runtimeMessageSchema, serverMessageSchema } from "./protocol.ts";

// The examples the Rust server's tests spell and read: a message either side changes alone fails one of the two.
const EXAMPLES = path.join(import.meta.dirname, "../../../tooling/crates/hot-core/tests/wire.json");

const examplesSchema = z.object({
  toHost: z.array(z.record(z.string(), z.unknown())),
  fromHost: z.array(z.record(z.string(), z.unknown()))
});
const examples = examplesSchema.parse(JSON.parse(readFileSync(EXAMPLES, "utf8")));

describe("the wire contract with the native server", () => {
  const directions = [
    {
      name: "reads every message of the server",
      messages: examples.toHost,
      schema: serverMessageSchema
    },
    {
      name: "spells every message as the server reads it",
      messages: examples.fromHost,
      schema: runtimeMessageSchema
    }
  ];

  for (const { name, messages, schema } of directions) {
    it(name, () => {
      for (const message of messages) {
        // Equal after parsing: a field the schema does not know is dropped, and shows here.
        assert.deepEqual(schema.parse(message), message);
      }
    });
  }

  it("has an example of every message type and no other", () => {
    const spelled = [...examples.toHost, ...examples.fromHost].map(({ type }) => String(type));
    assert.deepEqual([...new Set(spelled)].toSorted(), Object.values(NativeMessageType).toSorted());
  });
});
