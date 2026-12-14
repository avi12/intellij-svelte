import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { SecretsMessageType } from "#src/protocol/areas/platform/secrets.js";
import { CredentialType } from "#src/web-apis/storage/enums.js";

/** Where the id of the credential stored last is kept; a space keeps it apart from the ids a plugin would choose. */
const LAST_ID_KEY = "intellij-svelte last credential";
const idSchema = z
  .string()
  .min(1)
  .refine(id => id !== LAST_ID_KEY, "this id is reserved");
const dataSchema = z.object({
  id: idSchema,
  password: z.string().min(1)
});

/** What a `PasswordCredential` is made from. */
export type PasswordCredentialData = z.input<typeof dataSchema>;

/** Which credential to read: the one of `id`, or without it the one stored last. */
export interface CredentialRequestOptions {
  readonly password: true;
  readonly id?: string;
}

/**
 * The web's `PasswordCredential`: an id (a user name, or the name of a token) and its password.
 *
 * @example
 *   const credential = new PasswordCredential({ id: "apiToken", password: "t0ken" });
 *   await credentials.store(credential);
 */
export class PasswordCredential {
  readonly type = CredentialType.PASSWORD;
  readonly id: string;
  readonly password: string;

  constructor(data: PasswordCredentialData) {
    const parsed = dataSchema.safeParse(data);
    if (!parsed.success) {
      // The error names the member, never its value
      throw new TypeError(`PasswordCredential: give a non-empty id and password.\n${z.prettifyError(parsed.error)}`);
    }

    this.id = parsed.data.id;
    this.password = parsed.data.password;
  }
}

function read(key: string) {
  return ideLink().sendMessage(SecretsMessageType.READ_SECRET, { key });
}

function write({ key, value }: { key: string; value: string | null }) {
  return ideLink().sendMessage(SecretsMessageType.WRITE_SECRET, {
    key,
    value
  });
}

/**
 * `navigator.credentials` over the IDE's password store (the system keychain, or KeePass), under the plugin's
 * own name, never in a settings file. `delete` is the IDE's addition. The store cannot be listed, so `get`
 * without an `id` answers with the credential stored last.
 *
 * @example
 *   await credentials.store(new PasswordCredential({ id: "apiToken", password: "t0ken" }));
 *   const saved = await credentials.get({ password: true, id: "apiToken" }); // null when there is none
 *   await credentials.delete("apiToken");
 */
export const credentials = {
  /** Makes a `PasswordCredential` without storing it. */
  async create({ password }: { password: PasswordCredentialData }) {
    return new PasswordCredential(password);
  },
  /** The credential asked for, or `null` when there is none. */
  async get({ id }: CredentialRequestOptions) {
    const key = id === undefined ? await read(LAST_ID_KEY) : idSchema.parse(id);
    if (key === null) {
      return null;
    }

    const password = await read(key);
    return password === null
      ? null
      : new PasswordCredential({
          id: key,
          password
        });
  },
  /** Keeps the credential under its id, replacing what was there. */
  async store(credential: PasswordCredential) {
    await write({
      key: credential.id,
      value: credential.password
    });
    await write({
      key: LAST_ID_KEY,
      value: credential.id
    });
    return credential;
  },
  /** Forgets the credential of `id`; nothing happens when there is none. */
  async delete(id: string) {
    const key = idSchema.parse(id);
    await write({
      key,
      value: null
    });

    if ((await read(LAST_ID_KEY)) === key) {
      await write({
        key: LAST_ID_KEY,
        value: null
      });
    }
  }
} as const;
