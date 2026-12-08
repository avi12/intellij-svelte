// What each system says about its battery.

import { execFile } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";

import { z } from "zod";

import { NodePlatform } from "#src/lib/node-platform.js";

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const PERCENT = 100;
const LINUX_SUPPLIES = "/sys/class/power_supply";
// Win32_Battery's BatteryStatus: 1, 4 and 5 are the discharging ones.
const WINDOWS_DISCHARGING = new Set([1, 4, 5]);
// EstimatedRunTime's "unknown".
const WINDOWS_NO_ESTIMATE = 71_582_788;
const WINDOWS_QUERY =
  "Get-CimInstance Win32_Battery | Select-Object -First 1 | ForEach-Object { @{ status = $_.BatteryStatus; percent = $_.EstimatedChargeRemaining; minutes = $_.EstimatedRunTime } } | ConvertTo-Json -Compress";

const windowsSchema = z.object({
  status: z.number(),
  percent: z.number(),
  minutes: z.number().nullable()
});

/** One look at the battery, in the web's units. */
export interface BatteryReading {
  charging: boolean;
  level: number;
  chargingTime: number;
  dischargingTime: number;
}

/** What a machine without a battery reads as, as the web says. */
const NO_BATTERY: BatteryReading = {
  charging: true,
  level: 1,
  chargingTime: 0,
  dischargingTime: Number.POSITIVE_INFINITY
};

function reading({
  isCharging,
  percent,
  secondsLeft
}: {
  isCharging: boolean;
  percent: number;
  secondsLeft: number | null;
}) {
  const isFull = percent >= PERCENT;
  const isDischargingKnown = !isCharging && secondsLeft !== null;
  return {
    charging: isCharging,
    level: Math.min(percent, PERCENT) / PERCENT,
    chargingTime: isCharging && isFull ? 0 : Number.POSITIVE_INFINITY,
    dischargingTime: isDischargingKnown ? secondsLeft : Number.POSITIVE_INFINITY
  };
}

/** Reads the JSON of the Windows query; empty output is a machine without a battery. */
export function parseWindowsBattery(output: string) {
  if (!output.trim()) {
    return NO_BATTERY;
  }

  const { status, percent, minutes } = windowsSchema.parse(JSON.parse(output));
  const hasEstimate = minutes !== null && minutes < WINDOWS_NO_ESTIMATE;
  return reading({
    isCharging: !WINDOWS_DISCHARGING.has(status),
    percent,
    secondsLeft: hasEstimate ? minutes * SECONDS_PER_MINUTE : null
  });
}

/** Reads `pmset -g batt`. */
export function parseMacBattery(output: string) {
  const found = /(\d+)%;\s*([^;]+);(?:\s*(\d+):(\d+))?/u.exec(output);
  if (!found) {
    return NO_BATTERY;
  }

  const [, percent, state = "", hours, minutes] = found;
  const hasEstimate = hours !== undefined && minutes !== undefined;
  const secondsLeft = (Number(hours) * MINUTES_PER_HOUR + Number(minutes)) * SECONDS_PER_MINUTE;
  return reading({
    isCharging: state.trim() !== "discharging",
    percent: Number(percent),
    secondsLeft: hasEstimate ? secondsLeft : null
  });
}

async function readLinuxBattery() {
  const names = await readdir(LINUX_SUPPLIES).catch(() => []);
  const name = names.find(supply => supply.startsWith("BAT"));
  if (!name) {
    return NO_BATTERY;
  }

  const [capacity, status] = await Promise.all(
    ["capacity", "status"].map(file => readFile(join(LINUX_SUPPLIES, name, file), "utf8"))
  );
  return reading({
    isCharging: status?.trim() !== "Discharging",
    percent: Number(capacity),
    secondsLeft: null
  });
}

/** Asks the system for the battery's state now. */
export async function readBattery() {
  const run = promisify(execFile);
  if (process.platform === NodePlatform.WINDOWS) {
    const { stdout } = await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", WINDOWS_QUERY], {
      windowsHide: true
    });
    return parseWindowsBattery(stdout);
  }

  if (process.platform === NodePlatform.MAC) {
    const { stdout } = await run("pmset", ["-g", "batt"]);
    return parseMacBattery(stdout);
  }

  return readLinuxBattery();
}
