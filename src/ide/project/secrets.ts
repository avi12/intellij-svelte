import { ideLink } from "#src/ide/connection.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * Tokens and passwords, kept by the IDE's password store (the system keychain, or KeePass) under the plugin's own
 * name, never in a settings file. Each call is a round trip, so all three return promises.
 *
 * @example
 * await secrets.set("apiToken", "t0ken");
 * const token = await secrets.get("apiToken"); // null when there is none
 * await secrets.delete("apiToken");
 */
export const secrets = {
  /** The secret kept under `key`, or `null` when there is none. */
  get(key: string) {
    return ideLink().sendMessage(MessageType.READ_SECRET, { key });
  },
  /** Keeps `value` under `key`, replacing what was there. Positional, as the web's `Storage.setItem` is. */
  set(key: string, value: string) {
    return ideLink().sendMessage(MessageType.WRITE_SECRET, {
      key,
      value
    });
  },
  /** Forgets the secret kept under `key`; nothing happens when there is none. */
  delete(key: string) {
    return ideLink().sendMessage(MessageType.WRITE_SECRET, {
      key,
      value: null
    });
  }
} as const;
