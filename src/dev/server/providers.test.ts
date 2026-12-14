import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

import { renderDevelopmentEntryModule, renderProvidersModule } from "#src/pipeline/bundle/entry-module.js";
import { LANGUAGE_KINDS } from "#src/pipeline/kinds/language/language-kinds.js";
import { PROVIDER_KINDS } from "#src/pipeline/kinds/provider-kinds.js";
import { FoldingMessageType } from "#src/protocol/areas/editor/markers/folding.js";
import { CompletionMessageType } from "#src/protocol/areas/language/completion/completion.js";
import { TypingMessageType } from "#src/protocol/areas/language/completion/typing.js";
import { FileIconsMessageType } from "#src/protocol/areas/language/document/file-icons.js";
import { ProvidersMessageType } from "#src/protocol/areas/language/document/providers.js";
import type { BuildTaskRun } from "#src/protocol/areas/project/build-system.js";
import { BuildSystemMessageType } from "#src/protocol/areas/project/build-system.js";
import { VcsMessageType } from "#src/protocol/areas/project/vcs.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { DEVELOPMENT_PROVIDER_KINDS, provideInDevelopment, providersInDevelopment } from "./providers.ts";

const REQUEST = {
  provider: "notes",
  path: "/a.md",
  languageId: "markdown",
  text: "say hello",
  version: 1
};
const REQUEST_AT_END = {
  ...REQUEST,
  offset: REQUEST.text.length
};
const FILE = "../entrypoints/notes.folding.ts";

function folding(placeholder: string) {
  return {
    folding: {
      filePatterns: ["*.md"],
      run: () => [
        {
          start: 0,
          end: 3,
          placeholder
        }
      ]
    }
  };
}

test("dev swaps providers of every language kind", () => {
  assert.deepEqual(DEVELOPMENT_PROVIDER_KINDS.toSorted(), PROVIDER_KINDS.toSorted());
});

test("a provider added, edited or removed answers at once, and the IDE is told to ask again", async () => {
  const ide = await createFakeIde({ features: [providersInDevelopment] });
  let refreshes = 0;
  ide.host.onMessage(ProvidersMessageType.REFRESH_PROVIDERS, () => {
    refreshes += 1;
  });

  async function placeholders(modules: Readonly<Record<string, unknown>>) {
    provideInDevelopment(modules);
    await nextTick();
    const ranges = await ide.host.sendMessage(FoldingMessageType.FOLDING_RANGES, REQUEST);
    return ranges.map(({ placeholder }) => placeholder);
  }

  assert.deepEqual(await placeholders({}), []);
  assert.deepEqual(await placeholders({ [FILE]: folding("added") }), ["added"]);
  assert.deepEqual(await placeholders({ [FILE]: folding("edited") }), ["edited"]);
  assert.deepEqual(await placeholders({ "../entrypoints/notes.folding/index.ts": folding("folder") }), ["folder"]);
  assert.deepEqual(await placeholders({}), []);
  assert.equal(refreshes, 5);
  await ide.stop();
});

test("a completion provider edited in place answers its next question with the edit, and none is kept", async () => {
  const ide = await createFakeIde({ features: [providersInDevelopment] });
  ide.host.onMessage(ProvidersMessageType.REFRESH_PROVIDERS, () => {});

  async function labels(label?: string) {
    provideInDevelopment(
      label === undefined
        ? {}
        : {
            "../entrypoints/notes.completion.ts": {
              completion: {
                filePatterns: ["*.md"],
                run: () => [{ label }]
              }
            }
          }
    );
    await nextTick();
    const answer = await ide.host.sendMessage(CompletionMessageType.COMPLETE, REQUEST_AT_END);
    return answer.items.map(({ label: found }) => found);
  }

  assert.deepEqual(await labels("first"), ["first"]);
  assert.deepEqual(await labels("second"), ["second"]);
  assert.deepEqual(await labels(), []);
  await ide.stop();
});

test("a build system, which exports buildSystem, swaps its run as it is edited and goes when removed", async () => {
  const ide = await createFakeIde({ features: [providersInDevelopment] });
  const written: string[] = [];
  ide.host.onMessage(ProvidersMessageType.REFRESH_PROVIDERS, () => {});
  const steps: string[] = [];
  ide.host.onMessage(BuildSystemMessageType.BUILD_TASK_OUTPUT, ({ data: { text } }) => {
    written.push(text);
  });
  ide.host.onMessage(BuildSystemMessageType.BUILD_TASK_STEP, ({ data: { title, status } }) => {
    if (status === "success") {
      steps.push(title);
    }
  });

  async function ran(text?: string) {
    provideInDevelopment(
      text === undefined
        ? {}
        : {
            "../entrypoints/notes.build-system.ts": {
              buildSystem: {
                resolve: () => ({}),
                run({ write, step }: Pick<BuildTaskRun, "write" | "step">) {
                  write(text);
                  return step({
                    title: text,
                    work: () => undefined
                  });
                }
              }
            }
          }
    );
    return ide.host.sendMessage(BuildSystemMessageType.RUN_BUILD_TASKS, {
      runId: "build-1",
      provider: "notes",
      projectPath: "C:/project",
      tasks: ["count"],
      args: [],
      env: {}
    });
  }

  assert.deepEqual(await ran("added"), { error: null });
  assert.deepEqual(await ran("edited"), { error: null });
  assert.match((await ran()).error ?? "", /not part of the running plugin/u);
  assert.deepEqual(written, ["added", "edited"]);
  // The step an edited run opens is the edited one, and the task around it is told too
  assert.deepEqual(steps, ["added", "count", "edited", "count"]);
  await ide.stop();
});

test("a postfix entrypoint, which has templates and no run of its own, is taken", context => {
  const errors = context.mock.method(console, "error", () => {});
  provideInDevelopment({
    "../entrypoints/notes.postfix.ts": {
      postfix: {
        templates: {
          bold: {
            run: () => "**a**"
          }
        }
      }
    }
  });
  assert.equal(errors.mock.callCount(), 0);
});

test("the development entry imports no provider, so an edit of one never reaches it", () => {
  const entry = renderDevelopmentEntryModule(LANGUAGE_KINDS.slice(0, 1).map(kind => kind.contribute([])));
  assert.match(entry, /import "\.\/providers\.js";/u);
  assert.match(entry, /feature: providersInDevelopment \}/u);
  const providers = renderProvidersModule({
    kinds: ["folding", "banner"],
    entrypoints: "../entrypoints"
  });
  assert.match(providers, /\.\.\/entrypoints\/\*\.\{folding,banner\}\.\{ts,js\}/u);
  assert.match(providers, /import\.meta\.hot\?\.accept\(\);/u);
});

test("an icon table is the host's data, and a computed icon provider is swapped", async () => {
  const ide = await createFakeIde({ features: [providersInDevelopment] });
  ide.host.onMessage(ProvidersMessageType.REFRESH_PROVIDERS, () => {});
  const file = {
    provider: "status",
    path: "/a.md",
    name: "a.md",
    isDirectory: false
  };
  async function icon(modules: Readonly<Record<string, unknown>>) {
    provideInDevelopment(modules);
    await nextTick();
    const answer = await ide.host.sendMessage(FileIconsMessageType.FILE_ICON, file);
    return answer.icon;
  }
  const table = {
    "../entrypoints/toy.file-icons.ts": {
      icons: {
        "*.toy": "AllIcons.A.B"
      }
    }
  };
  function provider(name: string) {
    return {
      ...table,
      "../entrypoints/status.file-icons.ts": {
        icons: {
          filePatterns: ["*.md"],
          run: () => name
        }
      }
    };
  }

  assert.equal(await icon(provider("AllIcons.A.One")), "AllIcons.A.One");
  assert.equal(await icon(provider("AllIcons.A.Two")), "AllIcons.A.Two");
  assert.equal(await icon(table), null);
});

test("an edited onTyped answers at once, and rules without one are taken as the host's", async () => {
  const ide = await createFakeIde({ features: [providersInDevelopment] });
  ide.host.onMessage(ProvidersMessageType.REFRESH_PROVIDERS, () => {});

  async function texts(typing: object) {
    provideInDevelopment({
      "../entrypoints/notes.typing.ts": {
        typing
      }
    });
    await nextTick();
    const { edits } = await ide.host.sendMessage(TypingMessageType.TYPED, {
      ...REQUEST,
      provider: "notes",
      offset: 0,
      typed: "a"
    });
    return edits.map(({ text }) => text);
  }

  function inserting(text: string) {
    return {
      onTyped: () => [
        {
          start: 0,
          end: 0,
          text
        }
      ]
    };
  }

  assert.deepEqual(await texts(inserting("added")), ["added"]);
  assert.deepEqual(await texts(inserting("edited")), ["edited"]);
  assert.deepEqual(await texts({ filePatterns: ["*.md"] }), []);
});

test("an edit of a version control answers at once", async () => {
  const ide = await createFakeIde({ features: [providersInDevelopment] });
  ide.host.onMessage(ProvidersMessageType.REFRESH_PROVIDERS, () => {});
  function provide(content: string) {
    provideInDevelopment({
      "../entrypoints/snapshots.vcs.ts": {
        vcs: {
          name: "Snapshots",
          rootMarker: ".snapshots",
          changes: () => [],
          contentBefore: () => content,
          commit() {}
        }
      }
    });
  }

  const request = {
    provider: "snapshots",
    root: "/r",
    path: "/r/a"
  };
  provide("one");
  assert.equal((await ide.host.sendMessage(VcsMessageType.VCS_CONTENT_BEFORE, request)).content, "one");
  provide("two");
  assert.equal((await ide.host.sendMessage(VcsMessageType.VCS_CONTENT_BEFORE, request)).content, "two");
  provideInDevelopment({});
  await nextTick();
  await ide.stop();
});
