// Framework support: notice that a project uses a framework and offer to set the plugin up for it, once.

import { glob, readFile } from "node:fs/promises";
import path from "node:path";

import { ideLink } from "#src/ide/connection.js";
import { SKIPPED_FOLDERS } from "#src/ide/project/files/skipped-folders.js";
import { readProjectInfo } from "#src/ide/project/workspace/workspace.js";
import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import { Notification } from "#src/web-apis/notifications/notification.js";

const SET_UP = "setUp";
const NEVER = "never";

/** A framework the plugin supports. */
export interface FrameworkSupport {
  /** The framework's name, as the offer says it. */
  readonly name: string;
  /** Globs relative to the project's folder naming the files that can show the framework is used. */
  readonly files: string | readonly string[];
  /** Whether a file's text shows it; any file that matches does when left out. */
  isUsed?(text: string): boolean;
  /** Sets the project up, when the user presses the offer's button. */
  configure(found: { files: readonly string[] }): void | Promise<void>;
}

async function findFiles({
  basePath,
  files,
  isUsed
}: Pick<FrameworkSupport, "files"> & {
  basePath: string;
  isUsed: FrameworkSupport["isUsed"];
}) {
  const found: string[] = [];
  const patterns = typeof files === "string" ? [files] : [...files];
  for await (const file of glob(patterns, {
    cwd: basePath,
    exclude: name => SKIPPED_FOLDERS.has(path.basename(name))
  })) {
    const absolute = path.join(basePath, file);
    if (!isUsed || isUsed(await readFile(absolute, "utf8"))) {
      found.push(absolute);
    }
  }

  return found;
}

/**
 * Looks for a framework in the project and, when it is there, offers to set the plugin up for it, as the IDE's
 * "framework detected" balloon does. "Don't ask again" is remembered for the project. Call it as the plugin starts.
 *
 * @example
 * await offerFrameworkSupport({
 *   name: "Tailwind CSS", files: "package.json", isUsed: text => text.includes('"tailwindcss"'), configure: setUp
 * });
 * @param support - The framework, how to tell it is used, and what setting it up does.
 * @returns The files that show it, none when it is not used.
 * @see https://plugins.jetbrains.com/docs/intellij/framework.html
 */
export async function offerFrameworkSupport({ name, files, isUsed, configure }: FrameworkSupport) {
  const { basePath } = await readProjectInfo();
  if (basePath === null) {
    return [];
  }

  const found = await findFiles({
    basePath,
    files,
    isUsed
  });
  const key = `${PACKAGE_NAME}.framework.${name}`;
  const answered = await ideLink().sendMessage(PropertiesMessageType.READ_PROPERTY, { key });
  const isWorthAsking = found.length > 0 && answered === null;
  if (!isWorthAsking) {
    return found;
  }

  const offer = new Notification(`${name} detected`, {
    actions: [
      {
        action: SET_UP,
        title: "Configure"
      },
      {
        action: NEVER,
        title: "Don't ask again"
      }
    ],
    requireInteraction: true
  });
  offer.addEventListener("click", event => {
    const action = "action" in event ? event.action : "";
    const isDismissal = action !== SET_UP && action !== NEVER;
    if (isDismissal) {
      return;
    }

    offer.close();
    ideLink().notify(PropertiesMessageType.WRITE_PROPERTY, {
      key,
      value: String(action)
    });

    if (action === SET_UP) {
      Promise.resolve(configure({ files: found })).catch((error: unknown) => console.error(error));
    }
  });
  return found;
}
