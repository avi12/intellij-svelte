import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { z } from "zod";

// What `hot-core` puts before a module whose `using` the host's engine does not parse, called as the printed code does.

const HELPERS = new URL("../../../../../tooling/crates/hot-core/src/code/transform/lower/using.js", import.meta.url);

interface Resource {
  [Symbol.dispose]?: () => void;
  [Symbol.asyncDispose]?: () => Promise<void>;
}

interface Context {
  e: unknown;
  u: (value: Resource | null) => unknown;
  a: (value: Resource | null) => unknown;
  d: () => Promise<void> | undefined;
}

const moduleSchema = z.object({
  babelHelpers: z.object({ usingCtx: z.custom<() => Context>(value => typeof value === "function") })
});
const { usingCtx: openContext } = moduleSchema.parse(await import(HELPERS.href)).babelHelpers;

function failing(message: string) {
  return {
    [Symbol.dispose]() {
      throw new Error(message);
    }
  };
}

describe("`using` for an engine without it", () => {
  it("disposes of the last one first, and of none that is null", () => {
    const log: string[] = [];
    const context = openContext();
    for (const name of ["first", "second"]) {
      context.u({ [Symbol.dispose]: () => log.push(name) });
    }

    context.u(null);
    assert.equal(context.d(), undefined);
    assert.deepEqual(log, ["second", "first"]);
  });

  it("waits for each asynchronous one in turn", async () => {
    const log: string[] = [];
    const context = openContext();
    context.u({ [Symbol.dispose]: () => log.push("sync") });
    context.a({
      async [Symbol.asyncDispose]() {
        log.push("start");
        await Promise.resolve();
        log.push("end");
      }
    });
    await context.d();
    assert.deepEqual(log, ["start", "end", "sync"]);
  });

  it("keeps the error of the code and those of the disposals", () => {
    const context = openContext();
    context.u(failing("first"));
    context.u(failing("second"));
    context.e = new Error("body");
    assert.throws(
      () => context.d(),
      error => {
        assert.ok(error instanceof SuppressedError);
        assert.match(String(error.error), /first/u);
        assert.ok(error.suppressed instanceof SuppressedError);
        assert.match(String(error.suppressed.error), /second/u);
        assert.match(String(error.suppressed.suppressed), /body/u);
        return true;
      }
    );
  });

  it("refuses what cannot be disposed of", () => {
    assert.throws(() => openContext().u({}), TypeError);
  });
});
