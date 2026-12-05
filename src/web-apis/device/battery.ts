// `navigator.getBattery()`: the system is asked again once a minute while something listens.

import { holdUntilStop } from "#src/ide/session.js";

import { readBattery } from "./battery-readings.ts";
import type { BatteryReading } from "./battery-readings.ts";

const POLL_MILLISECONDS = 60_000;
const CHANGE_EVENTS = {
  charging: "chargingchange",
  level: "levelchange",
  chargingTime: "chargingtimechange",
  dischargingTime: "dischargingtimechange"
} as const satisfies Record<keyof BatteryReading, string>;
const FIELDS = ["charging", "level", "chargingTime", "dischargingTime"] as const;

type BatteryListener = (event: Event) => void;

/**
 * The web's `BatteryManager`.
 *
 * @example
 *   const battery = await getBattery();
 *   battery.addEventListener("levelchange", () => console.error(battery.level));
 */
export class BatteryManager extends EventTarget {
  charging = true;
  level = 1;
  chargingTime = 0;
  dischargingTime = Number.POSITIVE_INFINITY;
  private readonly read: () => Promise<BatteryReading>;
  private readonly listening = new Map<BatteryListener, () => void>();
  private timer: NodeJS.Timeout | undefined;

  constructor(read: () => Promise<BatteryReading> = readBattery) {
    super();
    this.read = read;
  }

  /** Reads the battery again and tells listeners what changed. */
  async refresh() {
    const next = await this.read();
    const changed = FIELDS.filter(field => this[field] !== next[field]);
    Object.assign(this, next);

    for (const field of changed) {
      this.dispatchEvent(new Event(CHANGE_EVENTS[field]));
    }
  }

  // Positional, as the web's EventTarget is.
  override addEventListener(type: string, listener: BatteryListener) {
    if (this.listening.has(listener)) {
      return;
    }

    super.addEventListener(type, listener);
    this.listening.set(
      listener,
      holdUntilStop(() => this.removeEventListener(type, listener))
    );
    this.timer ??= setInterval(() => {
      void this.refresh().catch((error: unknown) => console.error(error));
    }, POLL_MILLISECONDS).unref();
  }

  override removeEventListener(type: string, listener: BatteryListener) {
    super.removeEventListener(type, listener);
    this.listening.get(listener)?.();
    this.listening.delete(listener);

    if (this.listening.size === 0) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  /** Whether the system is being asked on a timer. */
  get isPolling() {
    return this.timer !== undefined;
  }
}

let manager: BatteryManager | undefined;

/**
 * `navigator.getBattery()`. A machine without a battery reads as full and charging.
 *
 * @example
 *   const { level, charging } = await getBattery();
 */
export async function getBattery() {
  manager ??= new BatteryManager();
  await manager.refresh();
  return manager;
}
