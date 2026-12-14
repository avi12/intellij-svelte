import assert from "node:assert/strict";
import { test } from "node:test";

import { searchFeature } from "#src/app/features/navigation/search.js";
import { SearchMessageType } from "#src/protocol/areas/navigation/search.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { omnibox } from "./omnibox.ts";
import { search } from "./search.ts";
import { sidePanel } from "./side-panel.ts";

test("sidePanel opens, disables and closes tool windows; search.query asks for a view", async () => {
  const ide = await createFakeIde();
  await sidePanel.open({ id: "Chat" });
  assert.ok(ide.openSidePanels.has("Chat"));
  await sidePanel.close({ id: "Chat" });
  await sidePanel.setOptions({
    id: "Chat",
    enabled: false
  });
  assert.deepEqual(await sidePanel.getOptions({ id: "Chat" }), { enabled: false });
  await assert.rejects(sidePanel.open({ id: "Chat" }));
  await search.query({ text: "TODO" });
  assert.deepEqual(ide.searchQueries, [
    {
      text: "TODO",
      view: "searchEverywhere"
    }
  ]);
  await ide.stop();
});

test("omnibox suggests in the search tab and hears what was chosen", async () => {
  const ide = await createFakeIde({
    features: [
      searchFeature({
        docs: {}
      })
    ]
  });
  const heard: string[] = [];
  omnibox.onInputStarted.addListener(() => heard.push("started"));
  omnibox.onInputChanged.addListener((query, suggest) =>
    suggest([
      {
        content: `page:${query}`,
        description: "<match>Open</match> &amp; read"
      }
    ])
  );
  omnibox.onInputEntered.addListener(content => heard.push(content));
  omnibox.onInputCancelled.addListener(() => heard.push("cancelled"));
  await omnibox.setDefaultSuggestion({ description: "Search for %s" });
  const results = await ide.host.sendMessage(SearchMessageType.SEARCH, {
    provider: "docs",
    query: "a"
  });
  assert.deepEqual(results, [
    {
      label: "Search for a",
      content: "a"
    },
    {
      label: "Open & read",
      content: "page:a"
    }
  ]);
  await ide.enterOmnibox("page:a");
  await ide.cancelOmnibox();
  assert.deepEqual(heard, ["started", "page:a", "cancelled"]);
  await ide.stop();
});
