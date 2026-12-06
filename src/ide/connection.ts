import type { IdeLink } from "#src/protocol/link.js";

declare global {
  /**
   * The link `runPlugin` connected. It lives on the global object, so a second copy of this module (a dev swap that
   * loads the framework again, or a rebuilt `dist`) reaches it instead of finding none.
   */
  var intellijSvelteIdeLink: IdeLink | null | undefined;
}

/** What an IDE call throws when the plugin is not running inside the host. */
export class IdeNotConnectedError extends Error {
  override readonly name: string = "IdeNotConnectedError";

  constructor() {
    super("the IDE is not connected: call this after runPlugin() has started");
  }
}

/** Makes `link` the one every IDE call goes through; `runPlugin` calls it once. */
export function connectIde(link: IdeLink | null) {
  globalThis.intellijSvelteIdeLink = link;
}

/** The link to the host; throws `IdeNotConnectedError` before `runPlugin`. */
export function ideLink() {
  const link = globalThis.intellijSvelteIdeLink;
  if (!link) {
    throw new IdeNotConnectedError();
  }

  return link;
}
