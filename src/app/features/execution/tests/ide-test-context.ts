// What a test of the plugin does to the IDE, over the wire.

import { mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";

import type { IdeTestContext } from "#src/pipeline/kinds/execution/tests/ide-test-definition.js";
import { DocumentsMessageType } from "#src/protocol/areas/editor/documents.js";
import { EditorMessageType } from "#src/protocol/areas/editor/editor.js";
import { IdeTestStep } from "#src/protocol/areas/execution/testing.js";
import { TestingMessageType } from "#src/protocol/areas/execution/testing.js";
import type { IdeLink } from "#src/protocol/link.js";

const CARET = "<caret>";
const FOLDER = ".ide-tests";
const WAIT_TIMEOUT_MS = 10_000;
const WAIT_STEP_MS = 50;

async function waitFor<Value>(assertion: () => Value | Promise<Value>) {
  const deadline = Date.now() + WAIT_TIMEOUT_MS;
  for (;;) {
    try {
      return await assertion();
    } catch (error) {
      if (Date.now() >= deadline) {
        throw error;
      }

      await delay(WAIT_STEP_MS);
    }
  }
}

/**
 * The context of one test, and what closes and removes the files it opened.
 *
 * @param link - The link to the host.
 * @returns The context, and `dispose`.
 * @example
 *   const { context, dispose } = createIdeTestContext(link);
 */
export function createIdeTestContext(link: IdeLink) {
  const opened: string[] = [];
  let folder: string | undefined;

  async function step(request: { step: IdeTestStep; path?: string; text?: string; offset?: number; id?: string }) {
    const answer = await link.sendMessage(TestingMessageType.IDE_TEST_STEP, request);
    return answer?.items ?? [];
  }

  async function details(request: { step: IdeTestStep; path: string }) {
    const items = await step(request);
    return items.flatMap(item => (typeof item === "string" ? [] : [item]));
  }

  function fileAt({ file, name }: { file: string; name: string }) {
    return {
      path: file,
      async text() {
        const document = await link.sendMessage(DocumentsMessageType.READ_DOCUMENT, { path: file });
        return document?.text ?? "";
      },
      async type(text: string) {
        await step({
          step: IdeTestStep.TYPE,
          path: file,
          text
        });
      },
      async runAction(id: string) {
        await step({
          step: IdeTestStep.ACTION,
          path: file,
          id
        });
      },
      async complete() {
        await step({
          step: IdeTestStep.COMPLETE,
          path: file
        });
        return waitFor(async () => {
          const items = await step({
            step: IdeTestStep.COMPLETIONS,
            path: file
          });
          if (items.length === 0) {
            throw new Error(`Completion offered nothing in ${name}`);
          }

          return items.flatMap(item => (typeof item === "string" ? [item] : []));
        });
      },
      async highlights() {
        const items = await details({
          step: IdeTestStep.HIGHLIGHTS,
          path: file
        });
        return items.map(({ message, severity = "", start, end = start }) => ({
          message,
          severity,
          start,
          end
        }));
      },
      async gutterIcons() {
        const items = await details({
          step: IdeTestStep.GUTTERS,
          path: file
        });
        return items.map(({ message, start }) => ({
          tooltip: message,
          start
        }));
      }
    };
  }

  const context: IdeTestContext = {
    waitFor,
    async openFile({ name, text = "" }) {
      if (folder === undefined) {
        const { basePath } = await link.sendMessage(EditorMessageType.READ_PROJECT_INFO);
        folder = path.join(basePath ?? tmpdir(), FOLDER, `${process.pid}-${Date.now()}`);
      }

      const file = path.join(folder, name).replaceAll("\\", "/");
      const caret = text.indexOf(CARET);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, text.replace(CARET, ""));
      await step({
        step: IdeTestStep.OPEN,
        path: file,
        ...(caret !== -1 && {
          offset: caret
        })
      });
      opened.push(file);
      return fileAt({
        file,
        name
      });
    }
  };

  return {
    context,
    async dispose() {
      for (const file of opened.splice(0)) {
        await step({
          step: IdeTestStep.CLOSE,
          path: file
        });
      }

      if (folder !== undefined) {
        await rm(folder, {
          recursive: true,
          force: true
        });
      }
    }
  };
}
