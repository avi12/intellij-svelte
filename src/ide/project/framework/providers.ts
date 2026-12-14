import { ideLink, IdeNotConnectedError } from "#src/ide/connection.js";
import type { ProviderKind } from "#src/protocol/areas/language/document/providers.js";
import { ProvidersMessageType } from "#src/protocol/areas/language/document/providers.js";

/**
 * Makes the IDE ask the language providers again: it forgets what it kept for the open files and re-runs the
 * highlighting, the inlays and the completion state. Call it when something a provider reads has changed that the
 * text does not show: a remote picture that arrived, a setting. Where the IDE is not connected (a dev server, a unit
 * test) there is nothing to refresh, so it does nothing instead of throwing.
 *
 * @example
 * settings.subscribe(() => void refreshProviders("inlays"));
 * await refreshProviders(); // every kind
 *
 * @param kind - One kind of provider (`"diagnostics"`, `"inlays"`, `"completion"`, `"hover"`, `"references"`, `"folding"`, `"markers"`, `"banner"`, `"tree"`, `"vcs"`); all when left out.
 */
export async function refreshProviders(kind?: ProviderKind) {
  try {
    await ideLink().sendMessage(ProvidersMessageType.REFRESH_PROVIDERS, { kind });
  } catch (error) {
    if (!(error instanceof IdeNotConnectedError)) {
      throw error;
    }
  }
}
