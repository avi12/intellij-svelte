import { gamepadsSchema } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon } from "#src/web-apis/devices/addon/load.js";
import { callAddon } from "#src/web-apis/devices/core/errors.js";
import { DeviceEventTarget } from "#src/web-apis/devices/core/events.js";
import { watchHotplug } from "#src/web-apis/devices/core/hotplug.js";
import { GamepadMappingType } from "#src/web-apis/devices/enums.js";

const CONNECTED_EVENT = "gamepadconnected";
const DISCONNECTED_EVENT = "gamepaddisconnected";

function read() {
  return gamepadsSchema.parse(callAddon(() => devicesAddon().readGamepads()));
}

function gamepad({ index, id, buttons, axes }: ReturnType<typeof read>[number], isConnected = true) {
  return {
    index,
    id,
    axes,
    buttons: buttons.map(({ isPressed, value }) => ({
      pressed: isPressed,
      touched: isPressed || value > 0,
      value
    })),
    connected: isConnected,
    mapping: GamepadMappingType.STANDARD,
    timestamp: performance.now()
  };
}

/** The web's `Gamepad`: a snapshot, read again for the next state. */
export type Gamepad = ReturnType<typeof gamepad>;

/** The web's `GamepadEvent`. */
export class GamepadEvent extends Event {
  readonly gamepad: Gamepad;

  constructor(type: string, { gamepad: changed }: { gamepad: Gamepad }) {
    super(type);
    this.gamepad = changed;
  }
}

/**
 * The web's `navigator.getGamepads`, in the standard mapping; read it on a timer, as a page does each frame.
 *
 * @returns The controllers by their `index`, `null` where none is.
 * @example
 *   const [pad] = getGamepads();
 *   console.log(pad?.buttons[0]?.pressed);
 */
export function getGamepads() {
  const slots: (Gamepad | null)[] = [];
  for (const entry of read()) {
    while (slots.length < entry.index) {
      slots.push(null);
    }

    slots[entry.index] = gamepad(entry);
  }

  return slots;
}

/**
 * Where `gamepadconnected` and `gamepaddisconnected` are heard, which a page hears on `window`.
 *
 * @example
 *   gamepadEvents.addEventListener("gamepadconnected", event => console.log(event));
 */
export const gamepadEvents = new DeviceEventTarget(
  watchHotplug({
    list: read,
    keyOf: entry => `${entry.index}:${entry.id}`,
    onChange({ device, isConnected }) {
      const type = isConnected ? CONNECTED_EVENT : DISCONNECTED_EVENT;
      gamepadEvents.dispatchEvent(new GamepadEvent(type, { gamepad: gamepad(device, isConnected) }));
    }
  })
);
