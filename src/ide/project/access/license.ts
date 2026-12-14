import { ideLink } from "#src/ide/connection.js";
import { LicensingMessageType } from "#src/protocol/areas/platform/licensing.js";

/**
 * The plugin's JetBrains Marketplace license. The config's `manifest.productDescriptor` names the product code; the
 * IDE's license is verified against JetBrains' certificates, as the Marketplace asks of a paid plugin.
 *
 * @example
 * const { state } = await license.check();
 * if (state === LicenseState.UNLICENSED) await license.requestRegistration("Sync needs a license");
 *
 * @see https://plugins.jetbrains.com/docs/marketplace/add-marketplace-license-verification-calls-to-the-plugin-code.html
 */
export const license = {
  /** The state of the license now. */
  check: () => ideLink().sendMessage(LicensingMessageType.GET_LICENSE, {}),
  /** Opens the IDE's license dialog at this plugin, with a line saying why. */
  async requestRegistration(message?: string) {
    await ideLink().sendMessage(LicensingMessageType.REQUEST_LICENSE, { message: message ?? null });
  }
};
