import assert from "node:assert/strict";
import { test } from "node:test";

import { viteOptionsSchema } from "./aliases.ts";

test("names the Vite option dev cannot honour", () => {
  for (const options of [
    { plugins: [] },
    {
      resolve: {
        dedupe: []
      }
    }
  ]) {
    const { error } = viteOptionsSchema.safeParse(options);
    assert.match(error?.issues[0]?.message ?? "", /only vite\.resolve\.alias is supported/u);
  }
});
