const BASE_UUID_SUFFIX = "-0000-1000-8000-00805f9b34fb";
const SHORT_UUID_DIGITS = 8;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/** The short UUIDs a few well-known services and characteristics go by, under the names of the GATT assigned numbers. */
const SERVICES = new Map<string, number>([
  ["battery_service", 0x18_0f],
  ["device_information", 0x18_0a],
  ["generic_access", 0x18_00],
  ["heart_rate", 0x18_0d],
  ["health_thermometer", 0x18_09]
]);

const CHARACTERISTICS = new Map<string, number>([
  ["battery_level", 0x2a_19],
  ["body_sensor_location", 0x2a_38],
  ["device_name", 0x2a_00],
  ["firmware_revision_string", 0x2a_26],
  ["heart_rate_control_point", 0x2a_39],
  ["heart_rate_measurement", 0x2a_37],
  ["manufacturer_name_string", 0x2a_29],
  ["model_number_string", 0x2a_24]
]);

/** A UUID as the web takes it: a 16 or 32 bit number, a full UUID, or a name of the assigned numbers. */
export type BluetoothServiceUUID = number | string;

function lookup({
  names,
  alias,
  kind
}: {
  names: ReadonlyMap<string, number>;
  alias: BluetoothServiceUUID;
  kind: string;
}) {
  if (typeof alias === "number") {
    return BluetoothUUID.canonicalUUID(alias);
  }

  const lower = alias.toLowerCase();
  if (UUID_PATTERN.test(lower)) {
    return lower;
  }

  const number = names.get(lower);
  if (number === undefined) {
    throw new TypeError(`'${alias}' is not a ${kind} UUID or a known name`);
  }

  return BluetoothUUID.canonicalUUID(number);
}

/**
 * The web's `BluetoothUUID`: turns the short forms of UUIDs into the full ones the device speaks.
 *
 * @example
 *   BluetoothUUID.getService("heart_rate"); // "0000180d-0000-1000-8000-00805f9b34fb"
 */
export const BluetoothUUID = {
  canonicalUUID(alias: number) {
    return `${alias.toString(16).padStart(SHORT_UUID_DIGITS, "0")}${BASE_UUID_SUFFIX}`;
  },
  getService(name: BluetoothServiceUUID) {
    return lookup({
      names: SERVICES,
      alias: name,
      kind: "service"
    });
  },
  getCharacteristic(name: BluetoothServiceUUID) {
    return lookup({
      names: CHARACTERISTICS,
      alias: name,
      kind: "characteristic"
    });
  }
};
