import assert from "node:assert/strict";
import { test } from "node:test";

import { INVALID_FILENAMES, SANITIZE_CASES, SUGGESTED_CASES, VALID_FILENAMES } from "./filename-rules.cases.ts";
import { filenameSegments, sanitizeFilename, suggestedFilename } from "./filename-rules.ts";

test("sanitizeFilename makes every suggested name safe on Windows", () => {
  for (const [suggested, expected] of SANITIZE_CASES) {
    assert.equal(sanitizeFilename(suggested), expected, JSON.stringify(suggested));
  }
});

test("filenameSegments splits a safe filename option", () => {
  for (const [filename, segments] of VALID_FILENAMES) {
    assert.deepEqual(filenameSegments(filename), segments, JSON.stringify(filename));
  }
});

test("filenameSegments refuses a filename option no file system takes", () => {
  for (const filename of INVALID_FILENAMES) {
    assert.equal(filenameSegments(filename), undefined, JSON.stringify(filename));
  }
});

test("suggestedFilename reads Content-Disposition, then the address", () => {
  for (const [url, disposition, expected] of SUGGESTED_CASES) {
    assert.equal(
      suggestedFilename({
        url,
        disposition
      }),
      expected,
      url
    );
  }
});
