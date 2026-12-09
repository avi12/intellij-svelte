import type { PluginFeatureContext } from "#src/app/feature.js";
import { decodeResult } from "#src/bridge/calls/call.js";
import { runInInvocation } from "#src/bridge/calls/invocation.js";
import { encodeValue } from "#src/bridge/calls/values.js";
import { errorText } from "#src/lib/errors.js";
import { jsonSchema } from "#src/messaging/json.js";
import { ExtensionsMessageType } from "#src/protocol/areas/platform/extensions.js";
import type { ExtensionCall } from "#src/protocol/areas/platform/extensions.js";

import { ShapeKind, shapeSchema } from "./shape.ts";
import type { Shape } from "./shape.ts";

/** One extension of the running plugin: what the generated entry hands over for each. */
export interface ExtensionBinding {
  readonly id: string;
  readonly shapes: Readonly<Record<string, Shape>>;
  readonly definition: { readonly implementation: Readonly<Record<string, unknown>> };
}

/**
 * Answers the platform's calls to the extensions of the plugin. An extension
 * that throws, or answers what its method's shape does not accept, is
 * reported once (to stderr, which the IDE logs) and answered for with nothing,
 * so the generated class falls back to its default and the platform never
 * sees the failure. Bindings are looked up by id on every call, so a
 * development run that loads the extensions again replaces them.
 *
 * @param bindings - The extensions, as the generated entry lists them.
 * @returns The feature `runPlugin` attaches.
 */
export function extensionsFeature(bindings: readonly ExtensionBinding[]) {
  const byId = new Map(bindings.map(binding => [binding.id, binding]));
  const reported = new Set<string>();

  function report({ id, reason }: { id: string; reason: string }) {
    if (!reported.has(id)) {
      reported.add(id);
      console.error(`intellij-svelte: the extension "${id}" ${reason}`);
    }
  }

  async function answer({ extensionId, method, args, invocationId }: ExtensionCall) {
    // Decoded before anything can give up, so every object the host sent has a handle that releases it.
    const values = args.map(decodeResult);
    const binding = byId.get(extensionId);
    if (binding === undefined) {
      report({
        id: extensionId,
        reason: "is not part of the running plugin: build it again, or restart `intellij-svelte dev`"
      });
      return null;
    }

    const implementation = binding.definition.implementation;
    const member = implementation[method];
    const shape = binding.shapes[method];
    if (typeof member !== "function" || shape === undefined) {
      return null;
    }

    try {
      const value: unknown = await runInInvocation({
        invocationId,
        run: () => member.apply(implementation, values)
      });
      if (shape.kind === ShapeKind.VOID) {
        return null;
      }

      const parsed = shapeSchema(shape).safeParse(value);
      const json = parsed.success ? jsonSchema.safeParse(encodeValue(parsed.data)) : undefined;
      if (json?.success === true) {
        return json.data;
      }

      report({
        id: extensionId,
        reason: `answered ${method} with something that is not a ${shape.kind}`
      });
    } catch (error) {
      report({
        id: extensionId,
        reason: `threw in ${method}: ${errorText(error)}`
      });
    }

    return null;
  }

  return ({ link, connected }: PluginFeatureContext) => {
    const stopCalls = link.onMessage(ExtensionsMessageType.EXTENSION_CALL, async ({ data }) => {
      await connected;
      return answer(data);
    });
    const stopNotifications = link.onMessage(ExtensionsMessageType.EXTENSION_NOTIFY, async ({ data }) => {
      await connected;
      await answer(data);
    });
    return () => {
      stopCalls();
      stopNotifications();
    };
  };
}
