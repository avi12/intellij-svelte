import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { hotswapAgent } from "./hotswap-agent.ts";

const folder = mkdtempSync(path.join(tmpdir(), "hotswap-agent-"));
after(() =>
  rmSync(folder, {
    recursive: true,
    force: true
  })
);

test("the agent is copied under a name its content gives, so a running one is never overwritten", () => {
  const library = path.join(folder, "hotswap_agent.dll");
  const exchange = path.join(folder, "exchange");
  const env = { INTELLIJ_SVELTE_HOTSWAP_AGENT: library };
  writeFileSync(library, "one");
  const first = hotswapAgent({
    exchange,
    env
  });
  writeFileSync(library, "two");
  const second = hotswapAgent({
    exchange,
    env
  });

  assert.match(path.basename(first), /^agent-[0-9a-f]{16}\.dll$/v);
  assert.notEqual(second, first);
  assert.equal(readFileSync(first, "utf8"), "one");
  assert.equal(
    hotswapAgent({
      exchange,
      env
    }),
    second
  );
});

test("a missing agent the variable names says to fix the variable", () => {
  const env = { INTELLIJ_SVELTE_HOTSWAP_AGENT: path.join(folder, "none.dll") };
  assert.throws(
    () =>
      hotswapAgent({
        exchange: folder,
        env
      }),
    /INTELLIJ_SVELTE_HOTSWAP_AGENT/v
  );
});
