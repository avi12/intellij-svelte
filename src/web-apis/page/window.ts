import { ideLink } from "#src/ide/connection.js";
import { WorkspaceMessageType } from "#src/protocol/areas/editor/workspace.js";

/**
 * The web's `window.open`: opens a page in the user's browser. Resolves `null`, as the web does for a window the
 * opener gets no handle to.
 *
 * @example
 *   await open("https://svelte.dev/docs");
 *
 * @param url - An `http` or `https` address; anything else is rejected.
 */
export async function open(url: string | URL) {
  await ideLink().sendMessage(WorkspaceMessageType.OPEN_IN_BROWSER, { url: String(url) });
  return null;
}
