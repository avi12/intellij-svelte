// runtime.onInstalled and onStartup: when the plugin was installed, updated and first run.

import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { holdUntilStop } from "#src/ide/session.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import type { ChromeEvent } from "#src/web-apis/events.js";

import { OnInstalledReason } from "./enums.ts";
import { pluginInfo } from "./environment/plugin-info.ts";

const PROPERTY = {
  key: "intellij-svelte.runtime",
  isGlobal: true
} as const;

const recordSchema = z.object({
  version: z.string(),
  ideSession: z.string()
});

/** What `runtime.onInstalled` says. */
export interface InstalledDetails {
  reason: OnInstalledReason;
  previousVersion?: string;
}

let started = Promise.withResolvers<void>();
let startup: ReturnType<typeof compareWithRecord> | undefined;

function parseRecord(stored: string | null) {
  try {
    return recordSchema.safeParse(JSON.parse(stored ?? "null")).data;
  } catch {
    return undefined;
  }
}

/** Compares this run with the one recorded, and records this one. */
async function compareWithRecord(connected: Promise<void>) {
  await connected;
  const { version, ideSession } = pluginInfo();
  const record = parseRecord(await ideLink().sendMessage(PropertiesMessageType.READ_PROPERTY, PROPERTY));
  const isNewVersion = record?.version !== version;
  const isNewSession = record?.ideSession !== ideSession;
  if (isNewVersion || isNewSession) {
    ideLink().notify(PropertiesMessageType.WRITE_PROPERTY, {
      ...PROPERTY,
      value: JSON.stringify({
        version,
        ideSession
      })
    });
  }

  let installed: InstalledDetails | undefined;
  if (!record) {
    installed = { reason: OnInstalledReason.INSTALL };
  } else if (isNewVersion) {
    installed = {
      reason: OnInstalledReason.UPDATE,
      previousVersion: record.version
    };
  }

  return {
    installed,
    isNewSession
  };
}

/** An event whose listeners are told what already happened by the time they were added. */
function createStartEvent<Args extends unknown[]>(
  argumentsOf: (found: Awaited<ReturnType<typeof compareWithRecord>>) => Args | undefined
) {
  const listeners = new Map<(...args: Args) => void, () => void>();

  function removeListener(listener: (...args: Args) => void) {
    listeners.get(listener)?.();
    listeners.delete(listener);
  }

  async function tell(listener: (...args: Args) => void) {
    startup ??= compareWithRecord(started.promise);
    const args = argumentsOf(await startup);
    const isStillListening = listeners.has(listener);
    if (args && isStillListening) {
      listener(...args);
    }
  }

  const event: ChromeEvent<Args> = {
    addListener(listener) {
      if (listeners.has(listener)) {
        return;
      }

      listeners.set(
        listener,
        holdUntilStop(() => removeListener(listener))
      );
      void tell(listener).catch((error: unknown) => console.error(error));
    },
    removeListener,
    hasListener: listener => listeners.has(listener),
    hasListeners: () => listeners.size > 0
  };
  return event;
}

export const onInstalled = createStartEvent<[details: InstalledDetails]>(({ installed }) => installed && [installed]);

export const onStartup = createStartEvent<[]>(({ isNewSession }) => (isNewSession ? [] : undefined));

/** Lets the start events read the record once the IDE answers; returns what forgets it when the run ends. */
export function startLifecycle(connected: Promise<unknown>) {
  const current = started;
  void connected.then(() => current.resolve());
  return () => {
    startup = undefined;
    started = Promise.withResolvers<void>();
  };
}
