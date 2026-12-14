import assert from "node:assert/strict";
import { test } from "node:test";

import { colorsFeature } from "#src/app/features/language/markers/colors.js";
import { searchFeature } from "#src/app/features/navigation/search.js";
import { structureFeature } from "#src/app/features/navigation/structure.js";
import { symbolsFeature } from "#src/app/features/navigation/symbols.js";
import { ColorsMessageType } from "#src/protocol/areas/language/insight/colors.js";
import { DocumentSymbolsMessageType } from "#src/protocol/areas/navigation/document-symbols.js";
import { SearchMessageType } from "#src/protocol/areas/navigation/search.js";
import { WorkspaceSymbolsMessageType } from "#src/protocol/areas/navigation/workspace-symbols.js";

import { DOCUMENT, PROVIDER, startFakeHost } from "./fixtures.ts";

const REQUEST = {
  provider: PROVIDER,
  ...DOCUMENT
};

test("documentSymbols returns the nested outline of a provider, and nothing for one that breaks the shape", async () => {
  const outline = [
    {
      name: "Say",
      start: 0,
      end: 9,
      children: [
        {
          name: "hello",
          start: 4,
          end: 9,
          nameStart: 4
        }
      ]
    }
  ];
  const { host, stop } = await startFakeHost([
    structureFeature({
      [PROVIDER]: {
        run: () => outline
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(DocumentSymbolsMessageType.DOCUMENT_SYMBOLS, REQUEST), outline);
  stop();

  const broken = await startFakeHost([
    structureFeature({
      [PROVIDER]: {
        run: () => [
          {
            name: "Say",
            start: 0,
            end: 9,
            children: [
              {
                name: "",
                start: 0,
                end: 1
              }
            ]
          }
        ]
      }
    })
  ]);
  assert.deepEqual(await broken.host.sendMessage(DocumentSymbolsMessageType.DOCUMENT_SYMBOLS, REQUEST), []);
  broken.stop();
});

test("a picked color is written as the color itself unless the provider says how", async () => {
  const change = {
    ...REQUEST,
    start: 0,
    end: 3,
    color: "#ff8800"
  } as const;
  const plain = await startFakeHost([
    colorsFeature({
      [PROVIDER]: {
        run: () => []
      }
    })
  ]);
  assert.equal(await plain.host.sendMessage(ColorsMessageType.COLOR_PRESENTATION, change), "#ff8800");
  plain.stop();

  const own = await startFakeHost([
    colorsFeature({
      [PROVIDER]: {
        run: () => [],
        present: ({ color }) => `color(${color})`
      }
    })
  ]);
  assert.equal(await own.host.sendMessage(ColorsMessageType.COLOR_PRESENTATION, change), "color(#ff8800)");
  own.stop();
});

test("symbols and search results are filled in with their defaults", async () => {
  const { host, stop } = await startFakeHost([
    symbolsFeature({
      [PROVIDER]: {
        run: () => [
          {
            name: "Alpha",
            path: "/a.md"
          }
        ]
      }
    }),
    searchFeature({
      [PROVIDER]: {
        run: ({ query }) => [
          {
            label: query,
            url: "https://example.com"
          },
          {
            label: "a",
            path: "/a.md"
          }
        ]
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(WorkspaceSymbolsMessageType.WORKSPACE_SYMBOLS, { provider: PROVIDER }), [
    {
      name: "Alpha",
      path: "/a.md",
      start: 0,
      goTo: "symbol"
    }
  ]);
  assert.deepEqual(
    await host.sendMessage(SearchMessageType.SEARCH, {
      provider: PROVIDER,
      query: "svelte"
    }),
    [
      {
        label: "svelte",
        url: "https://example.com"
      },
      {
        label: "a",
        path: "/a.md",
        start: 0
      }
    ]
  );
  stop();
});

test("dev: a run edited under a running host answers as edited, with no handler of the earlier run left", async () => {
  for (const label of ["before", "after"]) {
    const { host, stop } = await startFakeHost([
      searchFeature({
        [PROVIDER]: {
          run: () => [
            {
              label,
              path: "/a.md"
            }
          ]
        }
      })
    ]);
    const [result] = await host.sendMessage(SearchMessageType.SEARCH, {
      provider: PROVIDER,
      query: ""
    });
    assert.equal(result?.label, label);
    stop();
  }
});
