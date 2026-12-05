// What every object of a device shares: the addon's device, the ids of its resources and where errors go.

import { z } from "zod";

import type { NativeGpuDevice } from "#src/web-apis/gpu/addon/exports.js";

import { errorSchema } from "./answers.ts";

const errorsSchema = z.array(errorSchema);

/** The state one device and its objects share. */
export class DeviceCore {
  readonly native: NativeGpuDevice;
  isDestroyed = false;
  /** Set by the device: hears every error nothing caught. */
  report: (error: z.infer<typeof errorSchema>) => void = () => {};

  private lastId = 0;
  private isCheckPlanned = false;
  // What the web frees by collecting an object, the addon frees when JavaScript's one is collected
  private readonly collected = new FinalizationRegistry<number>(id => {
    if (!this.isDestroyed) {
      this.native.release(id);
    }
  });

  constructor(native: NativeGpuDevice) {
    this.native = native;
  }

  /** A new id, freed once `owner` is collected. */
  idFor(owner: object) {
    const id = ++this.lastId;
    this.collected.register(owner, id);
    return id;
  }

  /**
   * Runs a call of the addon as the web runs its own: on a destroyed device it does nothing, and what is not valid
   * becomes an error event, not an exception, except a descriptor of the wrong shape.
   */
  run(call: (native: NativeGpuDevice) => void) {
    if (this.isDestroyed) {
      return;
    }

    try {
      call(this.native);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (message.startsWith("TypeError: ")) {
        throw new TypeError(message.slice("TypeError: ".length), { cause: error });
      }

      this.report(["validation", message]);
    }

    this.planCheck();
  }

  private planCheck() {
    if (this.isCheckPlanned) {
      return;
    }

    this.isCheckPlanned = true;
    queueMicrotask(() => {
      this.isCheckPlanned = false;
      this.takeErrors();
    });
  }

  takeErrors() {
    if (this.isDestroyed) {
      return;
    }

    for (const error of errorsSchema.parse(JSON.parse(this.native.takeErrors()))) {
      this.report(error);
    }
  }
}
