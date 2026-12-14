import { ideLink } from "#src/ide/connection.js";
import { MessageIcon } from "#src/protocol/areas/ui/dialogs.js";
import { DialogsMessageType } from "#src/protocol/areas/ui/dialogs.js";

import { deviceError, DeviceErrorName } from "./errors.ts";

const CANCEL_LABEL = "Cancel";

/**
 * The browser's device chooser, as an IDE dialog with a button per device.
 *
 * @returns The device the user picked.
 * @throws {DOMException} `NotFoundError` when there is none to pick or the user cancels.
 * @example
 *   const port = await chooseDevice({ title: "Choose a serial port", devices, labelOf: port => port.path });
 */
export async function chooseDevice<Device>({
  title,
  devices,
  labelOf
}: {
  title: string;
  devices: readonly Device[];
  labelOf: (device: Device) => string;
}) {
  const isEmpty = devices.length === 0;
  const index = isEmpty
    ? null
    : await ideLink().sendMessage(DialogsMessageType.SHOW_MESSAGE, {
        title,
        message: title,
        buttons: [...devices.map(labelOf), CANCEL_LABEL],
        icon: MessageIcon.QUESTION
      });
  const chosen = devices[index ?? -1];
  if (chosen === undefined) {
    throw deviceError({
      name: DeviceErrorName.NOT_FOUND,
      message: isEmpty ? "No device matches the filters." : "The user did not choose a device."
    });
  }

  return chosen;
}

/**
 * Whether a device passes the web's filters: any of them, each by the fields it names; none given passes all.
 *
 * @example
 *   const isWanted = matchesFilters({ filters: [{ vendorId: 0x2341 }], device });
 */
export function matchesFilters({ filters, device }: { filters: readonly object[] | undefined; device: object }) {
  if (filters === undefined || filters.length === 0) {
    return true;
  }

  const fields = new Map<string, unknown>(Object.entries(device));
  return filters.some(filter =>
    Object.entries(filter).every(([name, wanted]) => wanted === undefined || fields.get(name) === wanted)
  );
}
