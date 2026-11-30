import assert from "node:assert/strict";
import { test } from "node:test";

import { compile, preprocess } from "svelte/compiler";

import { intellijDiagnostics } from "./diagnostics.ts";

const FILENAME = "Form.svelte";

async function warningsOf(source: string) {
  const diagnostics = intellijDiagnostics();
  const { code } = await preprocess(source, diagnostics.preprocess, { filename: FILENAME });
  const warnings: string[] = [];
  compile(code, {
    filename: FILENAME,
    warningFilter(warning) {
      const isKept = diagnostics.warningFilter(warning);
      if (isKept) {
        warnings.push(warning.message);
      }

      return false;
    }
  });
  return warnings;
}

test("a selector for a component instance is not unused, and one that matches nothing still warns", async () => {
  const warnings = await warningsOf(
    `<script>import { Panel, Button } from "intellij-svelte/components";</script>
<Panel class="row"><Button>Go</Button></Panel>
<style>
  .row { gap: 4px }
  button { margin: 1px }
  panel > button { margin: 2px }
  .missing { gap: 1px }
  :global(.elsewhere) { gap: 1px }
</style>`
  );
  assert.equal(warnings.length, 1, warnings.join("\n"));
  assert.match(warnings[0] ?? "", /\.missing/u);
});
