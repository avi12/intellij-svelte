// The base of every object a device makes: it serialises as its id, so a web descriptor goes to the addon as it is.

import type { DeviceCore } from "./device-core.ts";

/** An object of a device, under the id the addon knows it by. */
export class GpuObject {
  label: string;
  readonly id: number;
  readonly core: DeviceCore;

  constructor(core: DeviceCore, label = "") {
    this.core = core;
    this.label = label;
    this.id = core.idFor(this);
  }

  toJSON() {
    return this.id;
  }
}

/**
 * The id of an object the web types as WebGPU's own, which here is always one of ours.
 *
 * @throws {TypeError} When it came from somewhere else.
 * @example
 *   const id = idOf(descriptor.layout);
 */
export function idOf(object: object) {
  if (object instanceof GpuObject) {
    return object.id;
  }

  throw new TypeError("The object was not made by intellij-svelte's WebGPU");
}
