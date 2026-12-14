import assert from "node:assert/strict";
import { test } from "node:test";

import type { PluginFeature } from "#src/app/feature.js";
import { DOCUMENT, PROVIDER, startFakeHost } from "#src/app/features/language/tests/fixtures.js";
import { FormatAction } from "#src/protocol/areas/language/editing/formatter.js";
import { FormatterMessageType } from "#src/protocol/areas/language/editing/formatter.js";
import { PostfixMessageType } from "#src/protocol/areas/language/editing/postfix.js";
import { RenameMessageType } from "#src/protocol/areas/language/editing/rename.js";
import { createIdeLink } from "#src/protocol/link.js";
import { createOpsHost } from "#src/renderer/ops-host.js";
import { MemoryEnd } from "#src/transport/memory.js";

import { formatterFeature } from "./formatter.ts";
import { postfixFeature } from "./postfix.ts";
import { renameFeature } from "./rename.ts";

const EXPANSION = {
  provider: PROVIDER,
  ...DOCUMENT,
  offset: 3,
  key: "quote",
  start: 0,
  expression: "say"
};
const CARET = {
  provider: PROVIDER,
  ...DOCUMENT,
  offset: 6
};
const RENAMING = {
  ...CARET,
  start: 4,
  end: 9,
  name: "hello",
  newName: "bye"
};
const FORMATTING = {
  provider: PROVIDER,
  ...DOCUMENT,
  tabWidth: 2,
  useTabs: false,
  printWidth: 120,
  action: FormatAction.DOCUMENT
};

test("a template's text or { text, caret } is what takes the expression's place", async () => {
  const { host, stop } = await startFakeHost([
    postfixFeature({
      [PROVIDER]: {
        templates: {
          quote: {
            example: '"expr"',
            run: ({ expression }) => `"${expression}"`
          },
          call: {
            example: "f(expr)",
            run: ({ expression }) => ({
              text: `f(${expression})`,
              caret: 2
            })
          }
        }
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(PostfixMessageType.EXPAND_POSTFIX, EXPANSION), { text: '"say"' });
  assert.deepEqual(
    await host.sendMessage(PostfixMessageType.EXPAND_POSTFIX, {
      ...EXPANSION,
      key: "call"
    }),
    {
      text: "f(say)",
      caret: 2
    }
  );
  assert.equal(
    await host.sendMessage(PostfixMessageType.EXPAND_POSTFIX, {
      ...EXPANSION,
      key: "removed"
    }),
    null
  );
  stop();
});

test("without prepare the word at the caret is renamed, and run's edits come back", async () => {
  const { host, stop } = await startFakeHost([
    renameFeature({
      [PROVIDER]: {
        run: ({ start, end, newName }) => [
          {
            start,
            end,
            text: newName
          }
        ]
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(RenameMessageType.PREPARE_RENAME, CARET), {
    start: 4,
    end: 9,
    name: "hello"
  });
  assert.deepEqual(await host.sendMessage(RenameMessageType.RENAME_EDITS, RENAMING), {
    edits: [
      {
        start: 4,
        end: 9,
        text: "bye"
      }
    ]
  });
  stop();
});

test("prepare may refuse a place or name what the dialog starts with, and run may refuse a name", async () => {
  const { host, stop } = await startFakeHost([
    renameFeature({
      [PROVIDER]: {
        prepare: ({ offset }) =>
          offset > 3
            ? {
                start: 0,
                end: 3,
                placeholder: "said"
              }
            : null,
        run: () => ({ error: "Taken" })
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(RenameMessageType.PREPARE_RENAME, CARET), {
    start: 0,
    end: 3,
    name: "said"
  });
  assert.equal(
    await host.sendMessage(RenameMessageType.PREPARE_RENAME, {
      ...CARET,
      offset: 1
    }),
    null
  );
  assert.deepEqual(await host.sendMessage(RenameMessageType.RENAME_EDITS, RENAMING), {
    edits: [],
    error: "Taken"
  });
  stop();
});

test("a formatter gets the code style, and returning nothing leaves the file", async () => {
  const { host, stop } = await startFakeHost([
    formatterFeature({
      [PROVIDER]: {
        run: ({ text, tabWidth, printWidth }) => `${text} ${tabWidth}/${printWidth}`
      },
      silent: {
        run: () => undefined
      }
    })
  ]);
  assert.equal(await host.sendMessage(FormatterMessageType.FORMAT_DOCUMENT, FORMATTING), "say hello 2/120");
  assert.equal(
    await host.sendMessage(FormatterMessageType.FORMAT_DOCUMENT, {
      ...FORMATTING,
      provider: "silent"
    }),
    null
  );
  stop();
});

// A dev run applies an edit, an addition or a removal by detaching the features and attaching the new ones over the
// same link, with the app and the IDE left running.
test("an edited feature takes the old one's place on the same link, and a removed one stops answering", async () => {
  const [hostEnd, pluginEnd] = MemoryEnd.pair<unknown>();
  const unanswered: string[] = [];
  const host = createIdeLink({ transport: hostEnd });
  const link = createIdeLink({
    transport: pluginEnd,
    onUnhandled: ({ type }) => unanswered.push(type)
  });
  function attach(feature: PluginFeature) {
    return feature({
      link,
      host: createOpsHost({ send() {} }),
      connected: Promise.resolve(undefined),
      surfaces: new Map(),
      actions: new Map(),
      surfaceResolvers: new Set()
    });
  }

  const detach = attach(
    formatterFeature({
      [PROVIDER]: {
        run: () => "first"
      }
    })
  );
  assert.equal(await host.sendMessage(FormatterMessageType.FORMAT_DOCUMENT, FORMATTING), "first");
  detach?.();
  const remove = attach(
    formatterFeature({
      [PROVIDER]: {
        run: () => "second"
      }
    })
  );
  assert.equal(await host.sendMessage(FormatterMessageType.FORMAT_DOCUMENT, FORMATTING), "second");
  remove?.();
  await assert.rejects(host.sendMessage(FormatterMessageType.FORMAT_DOCUMENT, FORMATTING));
  assert.deepEqual(unanswered, [FormatterMessageType.FORMAT_DOCUMENT]);
  for (const feature of [postfixFeature({}), renameFeature({})]) {
    attach(feature)?.();
    attach(feature)?.();
  }
});

test("a selection and the imports go to their own functions, and one a formatter lacks answers nothing", async () => {
  const { host, stop } = await startFakeHost([
    formatterFeature({
      [PROVIDER]: {
        run: () => "all",
        formatRange: ({ start, end }) => `${start}-${end}`
      }
    })
  ]);
  const selected = {
    ...FORMATTING,
    action: FormatAction.SELECTION,
    range: {
      start: 1,
      end: 3
    }
  };
  assert.equal(await host.sendMessage(FormatterMessageType.FORMAT_DOCUMENT, selected), "1-3");
  assert.equal(
    await host.sendMessage(FormatterMessageType.FORMAT_DOCUMENT, {
      ...FORMATTING,
      action: FormatAction.IMPORTS
    }),
    null
  );
  stop();
});
