import { DialogsMessageType } from "#src/protocol/areas/ui/dialogs.js";
import { createFakeIde } from "#src/testing/fake-ide.js";

import { installDevicesAddon } from "#src/web-apis/devices/addon/load.js";
import { createFakeDevices } from "./fake-addon.ts";

/** Fake devices and a fake IDE whose user presses the first button of every dialog. */
export async function setUpDevices() {
  const devices = createFakeDevices();
  installDevicesAddon(devices.addon);
  const ide = await createFakeIde();
  ide.answer(DialogsMessageType.SHOW_MESSAGE, () => 0);
  return {
    devices,
    ide
  };
}
