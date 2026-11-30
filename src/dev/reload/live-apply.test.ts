import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

import { z } from "zod";

import { applyLive, describeLiveApply } from "./live-apply.ts";

const TIMING = {
  receiptMs: 300,
  applyMs: 2000,
  noticeMs: 50,
  pollMs: 10
};

/** A host that receives the request at once and answers after `holdMs`, as one behind a modal dialog does. */
async function host({ exchange, holdMs }: { exchange: string; holdMs: number }) {
  const request = path.join(exchange, "apply.json");
  for (let waited = 0; waited < 1000; waited += 5) {
    await delay(5);
    try {
      const { stamp } = z.object({ stamp: z.number() }).parse(JSON.parse(readFileSync(request, "utf8")));
      writeFileSync(path.join(exchange, "received.json"), JSON.stringify({ stamp }));
      await delay(holdMs);
      writeFileSync(
        path.join(exchange, "applied.json"),
        JSON.stringify({
          stamp,
          registered: 1,
          disposed: 0,
          notes: [],
          errors: []
        })
      );
      return;
    } catch {
      // Not written yet
    }
  }
}

function withExchange(run: (exchange: string) => Promise<void>) {
  return async () => {
    const exchange = mkdtempSync(path.join(tmpdir(), "live-apply-"));
    try {
      await run(exchange);
    } finally {
      rmSync(exchange, {
        recursive: true,
        force: true
      });
    }
  };
}

test(
  "a host that is held by a dialog is waited for past the receipt timeout, and dev says why once",
  withExchange(async exchange => {
    const notices: string[] = [];
    const [result] = await Promise.all([
      applyLive({
        exchange,
        changed: ["src/main/resources/intellij-svelte-dev.json", "app/textmate/toy/toy.json"],
        onWaiting: () => notices.push("waiting"),
        timing: TIMING
      }),
      host({
        exchange,
        holdMs: 500
      })
    ]);
    assert.equal(result?.registered, 1);
    assert.deepEqual(notices, ["waiting"]);
    const sent = z
      .object({
        resources: z.array(z.string()),
        appFiles: z.array(z.string())
      })
      .parse(JSON.parse(readFileSync(path.join(exchange, "apply.json"), "utf8")));
    assert.deepEqual([sent.resources, sent.appFiles], [["intellij-svelte-dev.json"], ["textmate/toy/toy.json"]]);
  })
);

test(
  "with no host to say it read the request, dev stops waiting and reloads instead",
  withExchange(async exchange => {
    const result = await applyLive({
      exchange,
      changed: [],
      timing: TIMING
    });
    assert.equal(result, undefined);
  })
);

test("the console line counts what was registered and removed", () => {
  const { summary } = describeLiveApply({
    result: {
      stamp: 1,
      registered: 2,
      disposed: 1,
      notes: [],
      errors: []
    },
    seconds: "4.5"
  });
  assert.equal(summary, "Applied live in 4.5 s: 2 registered, 1 removed");
});
