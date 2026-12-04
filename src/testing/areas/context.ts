import type { IdeLink } from "#src/protocol/link.js";

/** What each part of the fake IDE is given. */
export interface FakeAreaContext {
  /** The IDE's end of the link: a part answers with `onMessage` and plays the IDE with `sendMessage`. */
  readonly host: IdeLink;
  /** Lets what the plugin does in answer happen before the test looks. */
  settle(): Promise<void>;
}
