import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";

import { FileReader } from "./file-reader.ts";
import { FileReaderState } from "./reader-state.ts";

test("FileReader reads text and data URLs", async () => {
  const reader = new FileReader();
  reader.readAsText(new Blob(["hi"], { type: "text/plain" }));
  await once(reader, "loadend");
  assert.equal(reader.result, "hi");
  reader.readAsDataURL(new Blob(["hi"], { type: "text/plain" }));
  await once(reader, "loadend");
  assert.equal(reader.result, "data:text/plain;base64,aGk=");
});

test("a replaced module's read is aborted", () => {
  const scope = createReleaseScope();
  const reader = new FileReader();
  let isAborted = false;
  reader.onabort = () => (isAborted = true);
  scope.run(() => reader.readAsArrayBuffer(new Blob(["x"])));
  scope.release();
  assert.ok(isAborted);
  assert.equal(reader.readyState, FileReaderState.DONE);
});
