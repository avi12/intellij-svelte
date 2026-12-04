import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { MessageType, PROTOCOL_VERSION } from "./names/message-type.ts";
import { HOST_STATES, Part } from "./names/parts.ts";
import { Tag } from "./names/tag.ts";
import { WireKey } from "./names/wire-keys.ts";

const KOTLIN_ROOT = new URL("../../host/src/main/kotlin/com/avi12/intellijsvelte/", import.meta.url);

/** The `const val NAME = "value"` of one object of a Kotlin file, by name. */
function stringConstants({ file, object }: { file: string; object: string }) {
  const text = readFileSync(new URL(file, KOTLIN_ROOT), "utf8");
  const start = text.indexOf(`object ${object} {`);
  assert.notEqual(start, -1, `${file} has no object ${object}`);
  const body = text.slice(start, text.indexOf("\n}", start));
  return Object.fromEntries(
    [...body.matchAll(/const val (\w+) = "([^"]*)"/gu)].map(([, name, value]) => [name, value])
  );
}

/** The names of `wire/web/`: one `<Area>Wire.kt` per area of web APIs, whose `<Area>Message` holds its messages. */
function webMessageTypes() {
  const folder = new URL("wire/web/", KOTLIN_ROOT);
  const files = existsSync(folder) ? readdirSync(folder) : [];
  return files.map(file =>
    stringConstants({
      file: `wire/web/${file}`,
      object: file.replace(/Wire\.kt$/u, "Message")
    })
  );
}

test("the protocol version is the same constant on both ends", () => {
  const text = readFileSync(new URL("wire/MessageType.kt", KOTLIN_ROOT), "utf8");
  assert.equal(Number(/const val PROTOCOL_VERSION = (\d+)/u.exec(text)?.[1]), PROTOCOL_VERSION);
});

test("every message type of the TypeScript side is in the Kotlin host, spelled the same, and the reverse", () => {
  const kotlin = stringConstants({
    file: "wire/MessageType.kt",
    object: "MessageType"
  });
  assert.deepEqual(Object.assign({}, kotlin, ...webMessageTypes()), MessageType);
});

test("every widget tag of the TypeScript side is in the Kotlin host, spelled the same, and the reverse", () => {
  const kotlin = stringConstants({
    file: "ui/Names.kt",
    object: "Tag"
  });
  assert.deepEqual(kotlin, Tag);
});

test("every key of the style attribute is in the Kotlin host, spelled the same, and the reverse", () => {
  const kotlin = stringConstants({
    file: "ui/style/StyleKey.kt",
    object: "StyleKey"
  });
  assert.deepEqual(kotlin, WireKey);
});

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
