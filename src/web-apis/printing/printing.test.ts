import assert from "node:assert/strict";
import { test } from "node:test";

import { createReleaseScope } from "#src/ide/session.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { printing } from "./printing.ts";

test("a print job carries the document as it is when submitted, and its ticket", async () => {
  const ide = await createFakeIde();
  for (const text of ["first", "edited"]) {
    const scope = createReleaseScope();
    await scope.run(() =>
      printing.submitJob({
        job: {
          printerId: "Office",
          title: "Note",
          contentType: "text/plain",
          document: new Blob([text]),
          ticket: {
            print: {
              copies: {
                copies: 2
              }
            }
          }
        }
      })
    );
    scope.release();
  }

  assert.deepEqual(
    ide.printJobs.map(job => Buffer.from(job.document, "base64").toString()),
    ["first", "edited"]
  );
  assert.equal(ide.printJobs[0]?.copies, 2);
});
