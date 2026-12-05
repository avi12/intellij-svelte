import { midiPortsSchema } from "#src/web-apis/devices/addon/exports.js";
import { devicesAddon } from "#src/web-apis/devices/addon/load.js";
import { callAddon, deviceError, DeviceErrorName } from "#src/web-apis/devices/core/errors.js";
import { DeviceEventTarget } from "#src/web-apis/devices/core/events.js";
import { watchHotplug } from "#src/web-apis/devices/core/hotplug.js";
import { MIDIPortDeviceState } from "#src/web-apis/devices/enums.js";
import { confirm } from "#src/web-apis/page/dialogs.js";

import { MIDIInput, MIDIOutput } from "./ports.ts";

const STATE_EVENT = "statechange";

type PortEntry = ReturnType<typeof midiPortsSchema.parse>[number];

function listPorts() {
  return midiPortsSchema.parse(callAddon(() => devicesAddon().listMidiPorts()));
}

/** The web's `MIDIConnectionEvent`. */
export class MIDIConnectionEvent extends Event {
  readonly port: MIDIInput | MIDIOutput;

  constructor(port: MIDIInput | MIDIOutput) {
    super(STATE_EVENT);
    this.port = port;
  }
}

/**
 * The web's `MIDIAccess`.
 *
 * @example
 *   const access = await requestMIDIAccess();
 *   for (const input of access.inputs.values()) console.log(input.name);
 */
export class MIDIAccess extends DeviceEventTarget {
  readonly inputs = new Map<string, MIDIInput>();
  readonly outputs = new Map<string, MIDIOutput>();
  readonly sysexEnabled: boolean;

  constructor({ sysexEnabled }: { sysexEnabled: boolean }) {
    super(
      watchHotplug({
        list: listPorts,
        keyOf: entry => `${entry.isInput}:${entry.id}`,
        onChange: change => this.#change(change)
      })
    );
    this.sysexEnabled = sysexEnabled;
    for (const entry of listPorts()) {
      this.#add(entry);
    }
  }

  get onstatechange() {
    return this.handler(STATE_EVENT);
  }

  set onstatechange(handler: ((event: Event) => void) | null) {
    this.setHandler({
      type: STATE_EVENT,
      handler
    });
  }

  #add({ id, name, isInput }: PortEntry) {
    const description = {
      id,
      name,
      hasSysex: this.sysexEnabled
    };
    if (isInput) {
      const input = new MIDIInput(description);
      this.inputs.set(id, input);
      return input;
    }

    const output = new MIDIOutput(description);
    this.outputs.set(id, output);
    return output;
  }

  #change({ device: entry, isConnected }: { device: PortEntry; isConnected: boolean }) {
    const ports: Map<string, MIDIInput | MIDIOutput> = entry.isInput ? this.inputs : this.outputs;
    const port = ports.get(entry.id) ?? this.#add(entry);
    if (!isConnected) {
      port.state = MIDIPortDeviceState.DISCONNECTED;
      ports.delete(entry.id);
      void port.close();
    }

    this.dispatchEvent(new MIDIConnectionEvent(port));
  }
}

/**
 * The web's `navigator.requestMIDIAccess`. System exclusive messages need the user's consent.
 *
 * @example
 *   const access = await requestMIDIAccess();
 */
export async function requestMIDIAccess({ sysex = false }: { readonly sysex?: boolean } = {}) {
  const isRefused = sysex && !(await confirm("Allow this plugin to send and receive MIDI system exclusive messages?"));
  if (isRefused) {
    throw deviceError({
      name: DeviceErrorName.NOT_ALLOWED,
      message: "The user refused system exclusive messages."
    });
  }

  return new MIDIAccess({ sysexEnabled: sysex });
}
