// The closed sets of chrome.storage, navigator.credentials and chrome.alarms, which `intellij-svelte/enums` hands plugins.

/** The areas of `storage`, as `storage.onChanged` names them; `PROJECT` is the IDE's own, beside Chrome's three. */
export const StorageAreaName = {
  LOCAL: "local",
  SESSION: "session",
  PROJECT: "project",
  SYNC: "sync"
} as const;

/** One of `StorageAreaName`'s values. */
export type StorageAreaName = (typeof StorageAreaName)[keyof typeof StorageAreaName];

/** What a `Credential` is: the IDE's password store holds passwords only. */
export const CredentialType = {
  PASSWORD: "password"
} as const;

/** One of `CredentialType`'s values. */
export type CredentialType = (typeof CredentialType)[keyof typeof CredentialType];
