import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { z } from "zod";

import { NativeMessageType, runtimeMessageSchema, serverMessageSchema } from "#src/dev/native/protocol.js";
import { requestFrameSchema, responseFrameSchema } from "#src/messaging/frame.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { buildContract, serializeContract, serializeNativeExamples } from "./build.ts";

const FIXTURE = new URL("wire.schema.json", import.meta.url);
const NATIVE_EXAMPLES = new URL("../../../tooling/crates/hot-core/tests/wire.json", import.meta.url);

const nativeSchema = z.object({
  examples: z.array(z.record(z.string(), z.unknown()))
});
const fixtureSchema = z.object({
  protocolVersion: z.number(),
  frame: z.object({
    examples: z.array(
      z.object({
        frame: z.record(z.string(), z.unknown()),
        line: z.string()
      })
    )
  }),
  messages: z.record(z.string(), z.unknown()),
  native: z.object({
    toHost: nativeSchema,
    fromHost: nativeSchema
  })
});
const fixture = fixtureSchema.parse(JSON.parse(readFileSync(FIXTURE, "utf8")));

describe("the wire contract fixture", () => {
  it("is what the schemas give, so Kotlin and Rust read the current shapes", () => {
    assert.equal(readFileSync(FIXTURE, "utf8"), serializeContract(buildContract()), "run bun run gen:contract");
    assert.equal(readFileSync(NATIVE_EXAMPLES, "utf8"), serializeNativeExamples(), "run bun run gen:contract");
  });

  it("spells each frame example as a request or response and as its line", () => {
    for (const { frame, line } of fixture.frame.examples) {
      const schema = "type" in frame ? requestFrameSchema : responseFrameSchema;
      assert.deepEqual(schema.parse(frame), frame);
      const isRequest = "type" in frame;
      // The codec writes the data of a request that has none as null
      const written = isRequest ? Object.assign({ data: null }, frame) : frame;
      assert.deepEqual(JSON.parse(line), written);
    }
  });

  it("has the schemas of every message of the protocol and no other", () => {
    assert.deepEqual(Object.keys(fixture.messages).toSorted(), Object.values(MessageType).toSorted());
  });

  const directions = [
    {
      name: "reads every message of the server",
      messages: fixture.native.toHost.examples,
      schema: serverMessageSchema
    },
    {
      name: "spells every message as the server reads it",
      messages: fixture.native.fromHost.examples,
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

  it("has an example of every native message type and no other", () => {
    const spelled = [...fixture.native.toHost.examples, ...fixture.native.fromHost.examples].map(({ type }) =>
      String(type)
    );
    assert.deepEqual([...new Set(spelled)].toSorted(), Object.values(NativeMessageType).toSorted());
  });
});
