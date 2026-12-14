import { z } from "zod";

import { ideLink } from "#src/ide/connection.js";
import { PropertiesMessageType } from "#src/protocol/areas/platform/properties.js";
import { createChromeEvent } from "#src/web-apis/events.js";

const PROPERTY_KEY = "intellij-svelte.alarms";
const MILLISECONDS_PER_MINUTE = 60_000;
/** The longest delay a timer takes; a later alarm is waited for in steps. */
const MAXIMUM_DELAY = 2_147_483_647;

const minutesSchema = z.number().positive();
const alarmSchema = z.object({
  name: z.string(),
  scheduledTime: z.number(),
  periodInMinutes: minutesSchema.optional()
});
const createInfoSchema = z
  .strictObject({
    when: z.number().optional(),
    delayInMinutes: z.number().nonnegative().optional(),
    periodInMinutes: minutesSchema.optional()
  })
  .refine(
    ({ when, delayInMinutes }) => when === undefined || delayInMinutes === undefined,
    "give when or delayInMinutes, not both"
  )
  .refine(info => Object.values(info).some(value => value !== undefined), "say when the alarm goes off");

/** An alarm, as `chrome.alarms.Alarm`. */
export type Alarm = Readonly<z.infer<typeof alarmSchema>>;

/** When an alarm goes off: at `when` or after `delayInMinutes`, then every `periodInMinutes` if given. */
export type AlarmCreateInfo = Readonly<z.input<typeof createInfoSchema>>;

interface Pending {
  alarm: Alarm;
  timer?: NodeJS.Timeout;
}

const pending = new Map<string, Pending>();
let session = Promise.withResolvers<void>();
let loading: Promise<void> | undefined;

const fired = createChromeEvent<[alarm: Alarm]>({
  start() {
    // A listener is what makes the alarms of an earlier run matter
    void load().catch((error: unknown) => console.error(error));
    return () => {};
  }
});

function property() {
  return {
    key: PROPERTY_KEY,
    isGlobal: false
  };
}

function save() {
  ideLink().notify(PropertiesMessageType.WRITE_PROPERTY, {
    ...property(),
    value: JSON.stringify([...pending.values()].map(({ alarm }) => alarm))
  });
}

function nextAfterNow({ scheduledTime, periodInMinutes }: { scheduledTime: number; periodInMinutes: number }) {
  const period = periodInMinutes * MILLISECONDS_PER_MINUTE;
  const missed = Math.floor(Math.max(Date.now() - scheduledTime, 0) / period);
  return scheduledTime + (missed + 1) * period;
}

function arm(entry: Pending) {
  const delay = Math.min(Math.max(entry.alarm.scheduledTime - Date.now(), 0), MAXIMUM_DELAY);
  entry.timer = setTimeout(() => ring(entry), delay);
}

function ring(entry: Pending) {
  const { alarm } = entry;
  if (alarm.scheduledTime > Date.now()) {
    arm(entry);
    return;
  }

  const { name, scheduledTime, periodInMinutes } = alarm;
  if (periodInMinutes === undefined) {
    pending.delete(name);
  } else {
    entry.alarm = {
      ...alarm,
      scheduledTime: nextAfterNow({
        scheduledTime,
        periodInMinutes
      })
    };
    arm(entry);
  }

  save();
  fired.dispatch(alarm);
}

function schedule(alarm: Alarm) {
  clearTimeout(pending.get(alarm.name)?.timer);
  const entry: Pending = { alarm };
  pending.set(alarm.name, entry);
  arm(entry);
}

function parseStored(stored: string) {
  try {
    return z.array(alarmSchema).safeParse(JSON.parse(stored)).data ?? [];
  } catch {
    return [];
  }
}

async function restore(connected: Promise<void>) {
  await connected;
  const stored = await ideLink().sendMessage(PropertiesMessageType.READ_PROPERTY, property());
  for (const alarm of parseStored(stored ?? "[]")) {
    schedule(alarm);
  }
}

/** Reads what an earlier run left, once, before anything is read or changed. */
function load() {
  loading ??= restore(session.promise);
  return loading;
}

function forget(name: string) {
  const entry = pending.get(name);
  clearTimeout(entry?.timer);
  return pending.delete(name);
}

/**
 * Lets the alarms of a run reach the IDE once it answers; returns what stops their timers when the run ends. The
 * alarms stay stored, and the next run takes them up.
 */
export function startAlarms(connected: Promise<unknown>) {
  const current = session;
  void connected.then(() => current.resolve());
  return () => {
    for (const { timer } of pending.values()) {
      clearTimeout(timer);
    }

    pending.clear();
    loading = undefined;
    session = Promise.withResolvers<void>();
  };
}

/**
 * `chrome.alarms`, on timers of the plugin's process, kept with the open project. An alarm does not go off while
 * the project is closed: one that was due then goes off once when the plugin next listens or asks.
 *
 * @example
 *   alarms.onAlarm.addListener(({ name }) => console.error(name));
 *   await alarms.create("refresh", { periodInMinutes: 5 });
 *   await alarms.clear("refresh");
 */
export const alarms = {
  /** Sets the alarm of `name` (empty when left out), replacing the one that has it. */
  async create(...parameters: [info: AlarmCreateInfo] | [name: string, info: AlarmCreateInfo]) {
    const [name, info] = parameters.length === 1 ? ["", parameters[0]] : parameters;
    const { when, delayInMinutes, periodInMinutes } = createInfoSchema.parse(info);
    const delay = (delayInMinutes ?? periodInMinutes ?? 0) * MILLISECONDS_PER_MINUTE;
    await load();
    schedule({
      name,
      scheduledTime: when ?? Date.now() + delay,
      ...(periodInMinutes === undefined ? {} : { periodInMinutes })
    });
    save();
  },
  async get(name = "") {
    await load();
    return pending.get(name)?.alarm;
  },
  async getAll() {
    await load();
    return [...pending.values()].map(({ alarm }) => alarm);
  },
  /** Whether there was an alarm of `name` to clear. */
  async clear(name = "") {
    await load();
    const wasCleared = forget(name);
    if (wasCleared) {
      save();
    }

    return wasCleared;
  },
  async clearAll() {
    await load();
    const names = [...pending.keys()];
    for (const name of names) {
      forget(name);
    }
    save();
    return names.length > 0;
  },
  onAlarm: fired.event
} as const;
