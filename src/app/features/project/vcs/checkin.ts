import type { PluginFeatureContext } from "#src/app/feature.js";
import { errorText } from "#src/lib/errors.js";
import type { CheckinOptions } from "#src/pipeline/kinds/project/checkin.js";
import { MessageType } from "#src/protocol/names/message-type.js";

/**
 * Answers the IDE's Commit with each handler's check and tells it how the commit ended. A check that throws is
 * reported as the commit's problem, so the user decides instead of committing unchecked.
 *
 * @param handlers - Each handler's export, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function checkinFeature(handlers: Readonly<Record<string, CheckinOptions>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const stopChecking = link.onMessage(MessageType.BEFORE_CHECKIN, async ({ data: { provider, ...commit } }) => {
      await connected;
      try {
        return { problem: (await handlers[provider]?.beforeCheckin?.(commit)) || null };
      } catch (error) {
        return { problem: `the check "${provider}" failed: ${errorText(error)}` };
      }
    });
    const stopFinishing = link.onMessage(MessageType.CHECKIN_FINISHED, async ({ data: { provider, ...commit } }) => {
      await connected;
      await handlers[provider]?.afterCheckin?.(commit);
    });
    return () => {
      stopChecking();
      stopFinishing();
    };
  };
}
