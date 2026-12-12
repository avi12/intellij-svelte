import type { PluginFeature, PluginFeatureContext } from "#src/app/feature.js";
import { descriptorText, type PluginDefinition } from "#src/app/run-plugin.js";
import { createReleaseScope, releaseSafely } from "#src/ide/session.js";
import type { MessageHandler } from "#src/messaging/protocol-map.js";
import type { IdeProtocolMap } from "#src/protocol/protocol-map.js";

// Under `dev` the entry runs again after an edit, while the plugin keeps running: what the new run of the entry
// describes is compared with what is attached, and only the parts that differ are replaced.

/** One feature of the generated development entry, with what tells whether an edit changed it. */
export interface LiveFeature {
  /** The feature's source in the entry. */
  readonly key: string;

  /** The values the source is made from: a module that ran again exports new ones. */
  readonly inputs: readonly unknown[];

  readonly feature: PluginFeature;
}

/** What the development entry describes. */
export interface LiveDefinition extends Pick<PluginDefinition, "toolWindows" | "actions" | "background"> {
  readonly liveFeatures?: readonly LiveFeature[];
}

interface Attachment {
  readonly live: LiveFeature;
  detach(): void;
}

function isSame({ before, after }: { before: LiveFeature; after: LiveFeature }) {
  const isSameShape = before.key === after.key && before.inputs.length === after.inputs.length;
  return isSameShape && before.inputs.every((input, index) => input === after.inputs[index]);
}

/** Remembers the keys of a registry, to remove later those a feature added. */
function additionsTo(registry: Map<unknown, unknown> | Set<unknown>) {
  const before = new Set(registry.keys());
  return () => {
    const added = [...registry.keys()].filter(key => !before.has(key));
    return () => {
      for (const key of added) {
        registry.delete(key);
      }
    };
  };
}

/** Attaches a feature so that everything it adds to the plugin can be taken away again, whatever it returns. */
function attach({ context, live }: { context: PluginFeatureContext; live: LiveFeature }) {
  const scope = createReleaseScope();
  const listeners: (() => void)[] = [];
  function onMessage<Name extends keyof IdeProtocolMap>(
    ...[type, handler]: [Name, MessageHandler<IdeProtocolMap, Name>]
  ) {
    const remove = context.link.onMessage(type, handler);
    listeners.push(remove);
    return remove;
  }

  const registries = [context.surfaces, context.actions, context.surfaceResolvers].map(registry =>
    additionsTo(registry)
  );
  let removals: (() => void)[] = [];
  let cleanup: void | (() => void);
  function detach() {
    releaseSafely(() => cleanup?.());
    scope.release();
    for (const remove of [...listeners, ...removals]) {
      releaseSafely(remove);
    }
  }

  try {
    cleanup = scope.run(() =>
      live.feature({
        ...context,
        link: {
          ...context.link,
          onMessage
        }
      })
    );
  } catch (error) {
    removals = registries.map(added => added());
    detach();
    throw error;
  }

  removals = registries.map(added => added());
  const attachment: Attachment = {
    live,
    detach
  };
  return attachment;
}

/**
 * The parts of a running plugin that an edit can replace one at a time.
 *
 * @param actions - The table `runPlugin` reads each action's handler from; it is kept and filled again.
 * @returns `feature` and `background`, which `runPlugin` takes, and `update`, which takes what the entry describes.
 * @example
 *   const live = createLivePlugin(actions);
 *   live.update(definition);
 *   await runPlugin({ actions, features: [live.feature], background: live.background });
 */
export function createLivePlugin(actions: Record<string, NonNullable<PluginDefinition["actions"]>[string]>) {
  let definition: LiveDefinition = {};
  let context: PluginFeatureContext | null = null;
  let attachments: Attachment[] = [];
  const surfaces = new Set<string>();
  let backgroundScope: ReturnType<typeof createReleaseScope> | null = null;

  function applySurfaces(running: PluginFeatureContext) {
    for (const surface of surfaces) {
      running.surfaces.delete(surface);
    }

    surfaces.clear();
    for (const [key, component] of Object.entries(definition.toolWindows ?? {})) {
      const surface = descriptorText(key);
      running.surfaces.set(surface, component);
      surfaces.add(surface);
    }
  }

  /** Puts back the version that ran, so a new one that throws does not take the feature away. */
  function restore({
    running,
    previous,
    failures
  }: {
    running: PluginFeatureContext;
    previous: LiveFeature | undefined;
    failures: unknown[];
  }) {
    if (!previous) {
      return;
    }

    try {
      attachments.push(
        attach({
          context: running,
          live: previous
        })
      );
    } catch (error) {
      failures.push(error);
    }
  }

  function applyFeatures(running: PluginFeatureContext) {
    const wanted = definition.liveFeatures ?? [];
    const kept = attachments.filter(({ live }) =>
      wanted.some(after =>
        isSame({
          before: live,
          after
        })
      )
    );
    // Everything replaced goes before anything comes: a message takes one listener at a time
    const replaced = attachments.filter(attachment => !kept.includes(attachment));
    for (const attachment of replaced) {
      attachment.detach();
    }

    attachments = kept;
    const failures: unknown[] = [];
    for (const live of wanted) {
      if (
        kept.some(attachment =>
          isSame({
            before: attachment.live,
            after: live
          })
        )
      ) {
        continue;
      }

      try {
        attachments.push(
          attach({
            context: running,
            live
          })
        );
      } catch (error) {
        failures.push(error);
        restore({
          running,
          previous: replaced.find(attachment => attachment.live.key === live.key)?.live,
          failures
        });
      }
    }

    if (failures.length > 0) {
      throw new AggregateError(failures, failures.map(String).join("; "));
    }
  }

  async function runBackground() {
    backgroundScope = createReleaseScope();
    // Reported, not thrown: a start that fails here would leave the surfaces blank, with the plugin before it gone
    try {
      await backgroundScope.run(async () => definition.background?.());
    } catch (error) {
      console.error(error);
    }
  }

  // Not awaited: a background may run for as long as the plugin does, and a run that waits holds back every later one
  function background() {
    void runBackground();
  }

  function replaceActions() {
    for (const id of Object.keys(actions)) {
      delete actions[id];
    }

    Object.assign(actions, definition.actions);
  }

  return {
    background,
    feature(running: PluginFeatureContext) {
      context = running;
      applySurfaces(running);
      // The plugin starts with the features that attach: the one before it is gone, so failing here shows nothing
      try {
        applyFeatures(running);
      } catch (error) {
        console.error(error);
      }

      return () => {
        context = null;
        backgroundScope?.release();
        for (const attachment of attachments) {
          attachment.detach();
        }

        attachments = [];
      };
    },
    update(next: LiveDefinition) {
      const previous = definition;
      definition = next;
      replaceActions();

      if (!context) {
        return;
      }

      applySurfaces(context);

      // `backgroundScope` is set once `runPlugin` ran the background, which it does not do for the wizard's app
      const isBackgroundReplaced = previous.background !== next.background;
      if (backgroundScope && isBackgroundReplaced) {
        backgroundScope.release();
        background();
      }

      applyFeatures(context);
    }
  };
}
