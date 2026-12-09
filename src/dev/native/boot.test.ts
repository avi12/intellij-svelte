import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { REFRESH_KEY } from "#src/vite/runtime-patch.js";

// In a process of its own, as the IDE starts one: the test runner's hooks would patch the runtime whatever the host
// does. Only the built package runs that way.
const BUILT = new URL("../../../dist/dev/native/", import.meta.url).href;

test("the development host loads Svelte's runtime only once it can be read with the package's edits", () => {
  const script = `
    import { registerHooks } from "node:module";
    const { readSvelteForDevelopment } = await import(${JSON.stringify(`${BUILT}boot.js`)});
    readSvelteForDevelopment();
    let effects = "";
    registerHooks({
      load(url, context, nextLoad) {
        const loaded = nextLoad(url, context);
        if (url.endsWith("/internal/client/reactivity/effects.js")) effects = String(loaded.source);
        return loaded;
      }
    });
    await import(${JSON.stringify(`${BUILT}host.js`)});
    process.stdout.write(String(effects.includes(${JSON.stringify(REFRESH_KEY)})));
  `;

  const printed = execFileSync(process.execPath, ["--input-type=module", "--eval", script], {
    cwd: fileURLToPath(new URL("../../..", import.meta.url)),
    encoding: "utf8"
  });

  assert.equal(printed, "true");
});
