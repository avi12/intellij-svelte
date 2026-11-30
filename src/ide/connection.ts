import type { IdeLink } from "#src/protocol/link.js";

let activeLink: IdeLink | null = null;

/** What an IDE call throws when the plugin is not running inside the host. */
export class IdeNotConnectedError extends Error {
  override readonly name: string = "IdeNotConnectedError";

  constructor() {
    super("the IDE is not connected: call this after runPlugin() has started");
  }
}

/** Makes `link` the one every IDE call goes through; `runPlugin` calls it once. */
export function connectIde(link: IdeLink | null) {
  activeLink = link;
}

/** The link to the host; throws `IdeNotConnectedError` before `runPlugin`. */
export function ideLink() {
  if (!activeLink) {
    throw new IdeNotConnectedError();
  }

  return activeLink;
}
