import type { PluginFeatureContext } from "#src/app/feature.js";
import { createClickRegistry } from "#src/lib/click-registry.js";
import { errorText } from "#src/lib/errors.js";
import { FixesMessageType } from "#src/protocol/areas/language/completion/fixes.js";
import type { Fix, FixContext } from "#src/protocol/areas/language/completion/fixes.js";

/** The `command` of every fix a diagnostics or intentions provider offered, until the next answer under its key. */
const commands = createClickRegistry<FixContext>();

/**
 * Starts a new answer under `key` (a kind, a provider and a file, say), forgetting the old one's commands, and hands back
 * what swaps one fix's `command` for the `commandId` the host sends back with `fixCommand`.
 *
 * @example
 * const toWire = trackFixCommands("diagnostics:todo:/a.md");
 * toWire({ title: "Done", command: () => {} });
 * // { title: "Done", commandId: "1" }
 * @param key - What the fixes belong to.
 * @returns The function that turns one fix into the shape the host reads.
 */
export function trackFixCommands(key: string) {
  const keep = commands.track(key);
  return <Offered extends Fix>({ command, ...fix }: Offered) =>
    command === undefined
      ? fix
      : {
          ...fix,
          commandId: keep(context => command(context))
        };
}

/**
 * Runs the `command` of a fix the user chose, once its edits are made; one that throws is reported, never breaking
 * the link.
 *
 * @example
 * runPlugin({ features: [fixCommandsFeature] });
 * // the host sends { commandId: "1", path: "/a.md" } after the fix's edits
 * // and the kept command runs with { path: "/a.md" }
 * @param context - What `runPlugin` gives a feature.
 * @returns What stops listening.
 */
export function fixCommandsFeature({ link, connected }: PluginFeatureContext) {
  return link.onMessage(FixesMessageType.FIX_COMMAND, async ({ data: { commandId, path } }) => {
    await connected;
    try {
      await commands.click({
        clickId: commandId,
        input: {
          path
        }
      });
    } catch (error) {
      console.error(`intellij-svelte: the command of a fix failed: ${errorText(error)}`);
    }
  });
}
