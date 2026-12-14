import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTick } from "node:timers/promises";

import { inlineCompletionFeature } from "#src/app/features/language/completion/inline-completion.js";
import { provideInDevelopment, providersInDevelopment } from "#src/dev/server/providers.js";
import type { ExtensionPoint } from "#src/metadata/model.js";
import { bindKind } from "#src/pipeline/kinds/definition.js";
import {
  INLINE_COMPLETION_PROVIDER_CLASS,
  inlineCompletionKind
} from "#src/pipeline/kinds/language/completion/inline-completion.js";
import { InlineCompletionMessageType } from "#src/protocol/areas/language/completion/inline-completion.js";
import { ProvidersMessageType } from "#src/protocol/areas/language/document/providers.js";
import { createFakeIde } from "#src/testing/fake-ide.js";
import { splitForDevelopment } from "#src/toolchain/descriptor/descriptor.js";

import { DOCUMENT, PROVIDER, startFakeHost } from "./fixtures.ts";

const REQUEST = {
  provider: PROVIDER,
  ...DOCUMENT,
  offset: 7,
  requestId: "1"
};
const NOTHING = {
  text: null,
  isDone: true
};

test("a string is the whole ghost text, and nothing is no suggestion", async () => {
  let answer: string | null = "rest";
  const { host, stop } = await startFakeHost([
    inlineCompletionFeature({
      [PROVIDER]: {
        run: () => answer
      }
    })
  ]);
  assert.deepEqual(await host.sendMessage(InlineCompletionMessageType.INLINE_COMPLETE, REQUEST), {
    text: "rest",
    isDone: true
  });
  answer = null;
  assert.deepEqual(await host.sendMessage(InlineCompletionMessageType.INLINE_COMPLETE, REQUEST), NOTHING);
  stop();
});

test("an async iterable is read one piece per question", async () => {
  const { host, stop } = await startFakeHost([
    inlineCompletionFeature({
      [PROVIDER]: {
        async *run() {
          yield "al";
          yield "pha";
        }
      }
    })
  ]);
  function next() {
    return host.sendMessage(InlineCompletionMessageType.NEXT_INLINE_COMPLETION, { requestId: "1" });
  }

  assert.equal((await host.sendMessage(InlineCompletionMessageType.INLINE_COMPLETE, REQUEST)).text, "al");
  assert.equal((await next()).text, "pha");
  assert.deepEqual(await next(), NOTHING);
  stop();
});

test("a cancel aborts the provider's signal, and what it then throws is not reported", async context => {
  const errors = context.mock.method(console, "error", () => {});
  const started = Promise.withResolvers<AbortSignal>();
  const { host, stop } = await startFakeHost([
    inlineCompletionFeature({
      [PROVIDER]: {
        run: (_position, signal) =>
          new Promise<string>((_resolve, reject) => {
            signal.addEventListener("abort", () => reject(new Error("aborted")));
            started.resolve(signal);
          })
      }
    })
  ]);
  const asked = host.sendMessage(InlineCompletionMessageType.INLINE_COMPLETE, REQUEST);
  const signal = await started.promise;
  await host.sendMessage(InlineCompletionMessageType.CANCEL_INLINE_COMPLETION, { requestId: "1" });
  assert.ok(signal.aborted);
  assert.deepEqual(await asked, NOTHING);
  assert.equal(errors.mock.callCount(), 0);
  stop();
});

test("dev swaps an inline completion that is added, edited or removed", async () => {
  const { host, stop } = await createFakeIde({ features: [providersInDevelopment] });
  host.onMessage(ProvidersMessageType.REFRESH_PROVIDERS, () => {});
  async function suggested(modules: Readonly<Record<string, unknown>>) {
    provideInDevelopment(modules);
    await nextTick();
    const { text } = await host.sendMessage(InlineCompletionMessageType.INLINE_COMPLETE, REQUEST);
    return text;
  }

  const file = `../entrypoints/${PROVIDER}.inline-completion.ts`;
  function module(text: string) {
    return {
      inlineCompletion: {
        filePatterns: ["*.md"],
        run: () => text
      }
    };
  }
  assert.equal(await suggested({ [file]: module("added") }), "added");
  assert.equal(await suggested({ [file]: module("edited") }), "edited");
  assert.equal(await suggested({}), null);
  stop();
});

test("the registration applies live, and the options reach the host as data", () => {
  const { pluginXml, hostProperties } = bindKind(inlineCompletionKind).contribute([
    {
      name: "words",
      file: "/app/words.inline-completion.ts",
      filePatterns: ["*.md"],
      debounceMs: 20
    }
  ]);
  assert.deepEqual(JSON.parse(hostProperties["inlineCompletion"] ?? ""), [
    {
      provider: "words",
      filePatterns: ["*.md"],
      debounceMs: 20
    }
  ]);
  const point: ExtensionPoint = {
    name: "com.intellij.inline.completion.provider",
    area: "application",
    isDynamic: true,
    declaringPlugin: "com.intellij",
    kind: "interface",
    attributes: [],
    apiStatus: [],
    uses: 0
  };
  const split = splitForDevelopment({
    pluginXml: `<idea-plugin>\n  <extensions defaultExtensionNs="com.intellij">\n    ${pluginXml.extensions?.join("\n")}\n  </extensions>\n</idea-plugin>`,
    facts: {
      pointOf: name => (name === point.name ? point : undefined),
      topicOf: () => undefined
    }
  });
  assert.ok(JSON.stringify(split.contributions).includes(INLINE_COMPLETION_PROVIDER_CLASS));
  assert.ok(!split.pluginXml.includes(INLINE_COMPLETION_PROVIDER_CLASS));
});
