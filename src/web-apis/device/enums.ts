// The closed sets of navigator.wakeLock and the connectivity events, which `intellij-svelte/enums` hands plugins.

/** What `navigator.wakeLock.request` keeps awake. */
export const WakeLockType = {
  SCREEN: "screen"
} as const;

/** One of `WakeLockType`'s values. */
export type WakeLockType = (typeof WakeLockType)[keyof typeof WakeLockType];

/** The events of the global scope that say whether the machine has a network. */
export const ConnectivityEventType = {
  ONLINE: "online",
  OFFLINE: "offline"
} as const;

/** One of `ConnectivityEventType`'s values. */
export type ConnectivityEventType = (typeof ConnectivityEventType)[keyof typeof ConnectivityEventType];
