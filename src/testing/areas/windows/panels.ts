import { MessageType } from "#src/protocol/names/message-type.js";
import type { FakeAreaContext } from "#src/testing/areas/runtime/context.js";
import type { SearchView } from "#src/web-apis/panels/enums.js";

/** What the fake IDE answers, and the moves a test can make, for chrome.sidePanel, chrome.omnibox, chrome.search and chrome.identity. */
export function panelsFake({ host, settle }: FakeAreaContext) {
  const openSidePanels = new Set<string>();
  const disabledSidePanels = new Set<string>();
  const searchQueries: {
    text: string;
    view: SearchView;
  }[] = [];

  host.onMessage(MessageType.OPEN_SIDE_PANEL, ({ data: { id } }) => {
    if (disabledSidePanels.has(id)) {
      throw new Error(`The tool window "${id}" is disabled`);
    }

    openSidePanels.add(id);
  });
  host.onMessage(MessageType.CLOSE_SIDE_PANEL, ({ data: { id } }) => {
    openSidePanels.delete(id);
  });
  host.onMessage(MessageType.SET_SIDE_PANEL_OPTIONS, ({ data: { id, enabled } }) => {
    if (enabled) {
      disabledSidePanels.delete(id);
      return;
    }

    disabledSidePanels.add(id);
    openSidePanels.delete(id);
  });
  host.onMessage(MessageType.READ_SIDE_PANEL_OPTIONS, ({ data: { id } }) => ({
    enabled: !disabledSidePanels.has(id)
  }));
  host.onMessage(MessageType.QUERY_SEARCH, ({ data }) => {
    searchQueries.push(data);
  });

  return {
    /** The tool windows that are open, by id. */
    openSidePanels,
    /** What `search.query` asked for, oldest first. */
    searchQueries,
    /** The user chooses an omnibox suggestion. */
    async enterOmnibox(text: string) {
      await host.sendMessage(MessageType.OMNIBOX_ENTERED, { text });
      await settle();
    },
    /** The user closes the search with no suggestion chosen. */
    async cancelOmnibox() {
      await host.sendMessage(MessageType.OMNIBOX_CANCELLED, {});
      await settle();
    }
  };
}
