import type { PluginFeatureContext } from "#src/app/feature.js";
import { errorText } from "#src/lib/errors.js";
import type { CheckinOptions } from "#src/pipeline/kinds/project/checkin.js";
import { CheckinMessageType } from "#src/protocol/areas/project/checkin.js";

/**
 * Answers the IDE's Commit with each handler's check and tells it how the commit ended. A check that throws is
 * reported as the commit's problem, so the user decides instead of committing unchecked. A `commitMessage` that
 * throws leaves the dialog's message as it is, and the error goes to the IDE log.
 *
 * @param handlers - Each handler's export, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function checkinFeature(handlers: Readonly<Record<string, CheckinOptions>>) {
  return ({ link, connected }: PluginFeatureContext) => {
    const stopChecking = link.onMessage(
      CheckinMessageType.BEFORE_CHECKIN,
      async ({ data: { provider, ...commit } }) => {
        await connected;
        try {
          return { problem: (await handlers[provider]?.beforeCheckin?.(commit)) || null };
        } catch (error) {
          return { problem: `the check "${provider}" failed: ${errorText(error)}` };
        }
      }
    );
    const stopFinishing = link.onMessage(
      CheckinMessageType.CHECKIN_FINISHED,
      async ({ data: { provider, ...commit } }) => {
        await connected;
        await handlers[provider]?.afterCheckin?.(commit);
      }
    );
    const stopMessage = link.onMessage(
      CheckinMessageType.COMMIT_MESSAGE,
      async ({ data: { provider, ...request } }) => {
        await connected;
        try {
          return { message: (await handlers[provider]?.commitMessage?.(request)) ?? null };
        } catch (error) {
          console.error(`the commit message of "${provider}" failed: ${errorText(error)}`);
          return { message: null };
        }
      }
    );
    return () => {
      stopChecking();
      stopFinishing();
      stopMessage();
    };
  };
}
