import assert from "node:assert/strict";
import { test } from "node:test";

import { surroundFeature } from "#src/app/features/language/editing/surround.js";
import { DOCUMENT, PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { PostfixMessageType } from "#src/protocol/areas/language/editing/postfix.js";

import { wrapInComponent } from "./surround-component.ts";

test("a one-line selection is wrapped in place, with the attributes after the name", () => {
  assert.deepEqual(
    wrapInComponent({
      text: "<p>hi there</p>",
      start: 3,
      end: 11,
      name: "Button",
      attributes: 'variant="accent"'
    }),
    { text: '<Button variant="accent">hi there</Button>' }
  );
});

test("a multi-line selection gets tags on their own lines and moves one step in", () => {
  const text = "  <p>\n    a\n\n    b\n  </p>";
  const start = text.indexOf("a");
  const end = text.indexOf("b") + 1;
  assert.deepEqual(
    wrapInComponent({
      text,
      start,
      end,
      name: "Card"
    }),
    {
      text: "<Card>\n      a\n\n      b\n    </Card>"
    }
  );
});

test("whitespace around the selection stays outside, and nothing is wrapped around only whitespace", () => {
  assert.deepEqual(
    wrapInComponent({
      text: " x\n",
      start: 0,
      end: 3,
      name: "A"
    }),
    { text: " <A>x</A>\n" }
  );
  assert.equal(
    wrapInComponent({
      text: "  ",
      start: 0,
      end: 2,
      name: "A"
    }),
    null
  );
});

test("the host is offered the components and expands the one it chose", async () => {
  const { host, stop } = await startFakeHost([
    surroundFeature({
      [PROVIDER]: {
        components: (_document, { context, range }) => [
          context.selection === "hello" && range.start === 4 && range.end === 9 ? "Card" : "Wrong",
          {
            name: "Button",
            attributes: 'variant="accent"',
            label: "Accent button"
          }
        ]
      }
    })
  ]);
  const request = {
    provider: PROVIDER,
    ...DOCUMENT,
    offset: 9,
    start: 4,
    expression: "hello"
  };
  assert.deepEqual(await host.sendMessage(PostfixMessageType.SURROUND_COMPONENTS, request), [
    { name: "Card" },
    {
      name: "Button",
      attributes: 'variant="accent"',
      label: "Accent button"
    }
  ]);
  assert.deepEqual(
    await host.sendMessage(PostfixMessageType.EXPAND_SURROUND, {
      ...request,
      key: "Button"
    }),
    {
      text: '<Button variant="accent">hello</Button>'
    }
  );
  assert.equal(
    await host.sendMessage(PostfixMessageType.EXPAND_SURROUND, {
      ...request,
      key: "Gone"
    }),
    null
  );
  stop();
});

test("an import goes after the instance script tag, and not when the name is imported", async () => {
  const { importInsertion } = await import("./surround-import.ts");
  const base = {
    name: "Card",
    from: "./Card.svelte",
    isDefault: true
  };
  assert.deepEqual(
    importInsertion({
      ...base,
      text: '<script lang="ts">\n  let a = 1;\n</script>\n<p/>'
    }),
    {
      offset: 18,
      text: '\n  import Card from "./Card.svelte";'
    }
  );
  assert.deepEqual(
    importInsertion({
      ...base,
      text: "<p/>"
    }),
    {
      offset: 0,
      text: '<script>\n  import Card from "./Card.svelte";\n</script>\n\n'
    }
  );
  assert.equal(
    importInsertion({
      ...base,
      text: '<script>\n  import Card from "./x";\n</script>'
    }),
    null
  );
  assert.deepEqual(
    importInsertion({
      name: "Card",
      from: "lib",
      text: "<script module></script><script></script>"
    }),
    {
      offset: 32,
      text: '\n  import { Card } from "lib";'
    }
  );
});
