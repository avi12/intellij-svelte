// The closed sets of EventSource, which `intellij-svelte/enums` hands plugins.

/** `EventSource.readyState`, with the web's numbers. */
export const EventSourceState = {
  CONNECTING: 0,
  OPEN: 1,
  CLOSED: 2
} as const;

/** One of `EventSourceState`'s values. */
export type EventSourceState = (typeof EventSourceState)[keyof typeof EventSourceState];
