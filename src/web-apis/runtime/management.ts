import { ExtensionInstallType } from "./enums.ts";
import { pluginInfo } from "./environment/plugin-info.ts";

/** One plugin in `chrome.management`'s shape. */
export interface ExtensionInfo {
  id: string;
  name: string;
  version: string;
  description: string;
  enabled: boolean;
  installType: ExtensionInstallType;
  /** Who made it; the IDE has this, Chrome's `ExtensionInfo` does not. */
  vendor: string;
}

/**
 * `chrome.management.getSelf`. The IDE keeps the list of other plugins to itself, so there is no `get` or `getAll`.
 *
 * @example
 *   const { version, installType } = await management.getSelf();
 */
export const management = {
  /**
   * This plugin, as the IDE loaded it.
   *
   * @example
   *   const { installType } = await management.getSelf();
   */
  async getSelf() {
    const { id, name, version, description, vendor, isDevelopment } = pluginInfo();
    const installType: ExtensionInstallType = isDevelopment
      ? ExtensionInstallType.DEVELOPMENT
      : ExtensionInstallType.NORMAL;
    const self: ExtensionInfo = {
      id,
      name,
      version,
      description,
      enabled: true,
      installType,
      vendor
    };
    return self;
  }
};
