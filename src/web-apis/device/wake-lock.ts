// `navigator.wakeLock`: a child process of the system's own tool holds the display awake until it ends.

import { spawn } from "node:child_process";
import { once } from "node:events";

import { holdUntilStop } from "#src/ide/session.js";
import { NodePlatform } from "#src/lib/node-platform.js";

import { WakeLockType } from "./enums.ts";

const RELEASE = "release";

// ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED, held until the process that asked is gone.
function windowsScript(parent: number) {
  return `$kernel = Add-Type -Name Power -Namespace IntellijSvelte -PassThru -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'; $null = $kernel::SetThreadExecutionState([uint32]"0x80000003"); Wait-Process -Id ${parent}`;
}

/** The command that keeps the display awake for as long as it runs, and ends with the process `parent`. */
export function wakeCommand({ platform, parent }: { platform: NodeJS.Platform; parent: number }) {
  if (platform === NodePlatform.WINDOWS) {
    return {
      command: "powershell.exe",
      args: ["-NoProfile", "-NonInteractive", "-Command", windowsScript(parent)]
    };
  }

  if (platform === NodePlatform.MAC) {
    return {
      command: "caffeinate",
      args: ["-d", "-i", "-w", String(parent)]
    };
  }

  return {
    command: "systemd-inhibit",
    args: ["--what=idle:sleep", "--why=plugin", "tail", `--pid=${parent}`, "-f", "/dev/null"]
  };
}

/**
 * The web's `WakeLockSentinel`: `release()` lets the display sleep again, and the `release` event says it may.
 *
 * @example
 *   const sentinel = await wakeLock.request();
 *   await sentinel.release();
 */
export class WakeLockSentinel extends EventTarget {
  readonly type: WakeLockType = WakeLockType.SCREEN;
  released = false;
  onrelease: ((event: Event) => void) | null = null;
  private readonly end: () => void;

  constructor(end: () => void) {
    super();
    this.end = end;
  }

  async release() {
    this.settle();
  }

  /** Ends the lock once. */
  settle() {
    if (this.released) {
      return;
    }

    this.released = true;
    this.end();
    const event = new Event(RELEASE);
    this.onrelease?.(event);
    this.dispatchEvent(event);
  }
}

/**
 * `navigator.wakeLock`. The lock ends with `release()`, when the plugin stops or with the app's process.
 *
 * @example
 *   const sentinel = await wakeLock.request("screen");
 */
export const wakeLock = {
  async request(type: WakeLockType = WakeLockType.SCREEN) {
    if (type !== WakeLockType.SCREEN) {
      throw new TypeError("wakeLock.request: the only type is WakeLockType.SCREEN");
    }

    const { command, args } = wakeCommand({
      platform: process.platform,
      parent: process.pid
    });
    const child = spawn(command, args, {
      stdio: "ignore",
      windowsHide: true
    });
    const sentinel = new WakeLockSentinel(() => {
      letGo();
      child.kill();
    });
    const letGo = holdUntilStop(() => sentinel.settle());
    try {
      await once(child, "spawn");
    } catch (cause) {
      sentinel.settle();
      throw new DOMException(`wakeLock.request: could not run ${command}: ${String(cause)}`, "NotAllowedError");
    }

    child.unref();
    child.once("exit", () => sentinel.settle());
    return sentinel;
  }
};
