import type { WebGlobals } from "#src/web-apis/web-globals.js";

import { BatteryManager, getBattery } from "./battery.ts";
import { isOnLine } from "./connectivity.ts";
import { deviceMemory } from "./memory.ts";
import { wakeLock, WakeLockSentinel } from "./wake-lock.ts";

/** What this group puts where a browser has it; Node already gives `navigator.hardwareConcurrency`. */
export const DEVICE_GLOBALS: WebGlobals = {
  global: {
    BatteryManager,
    WakeLockSentinel
  },
  navigator: {
    deviceMemory,
    getBattery,
    wakeLock
  },
  navigatorGetters: {
    onLine: isOnLine
  }
};
