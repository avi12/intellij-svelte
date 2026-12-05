// What this folder gives plugins: the battery, the wake lock, the device's memory and whether it is online.

export { BatteryManager, getBattery } from "./battery.ts";
export * from "./enums.ts";
export { deviceMemory } from "./memory.ts";
export { wakeLock, WakeLockSentinel } from "./wake-lock.ts";
