import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";

import { SearchView } from "./enums.ts";

/**
 * Opens one of the IDE's searches with the text filled in.
 *
 * @example
 *   await search.query({ text: "TODO", view: SearchView.FIND_IN_FILES });
 */
async function query({
  text,
  view = SearchView.SEARCH_EVERYWHERE
}: {
  readonly text: string;
  readonly view?: SearchView;
}) {
  await ideLink().sendMessage(MessageType.QUERY_SEARCH, {
    text,
    view
  });
}

/**
 * `chrome.search` over Search Everywhere and Find in Files.
 *
 * @example
 *   await search.query({ text: "TODO" });
 */
export const search = { query } as const;
