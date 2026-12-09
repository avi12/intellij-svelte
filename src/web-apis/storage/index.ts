// chrome.storage, navigator.credentials and chrome.alarms, beside the web storage: what this folder gives plugins.
export { alarms } from "./alarms.ts";
export type { Alarm, AlarmCreateInfo } from "./alarms.ts";
export { storage } from "./chrome-storage.ts";
export type { StorageArea, StorageChange, StorageChanges, StorageKeys } from "./chrome-storage.ts";
export { credentials, PasswordCredential } from "./credentials.ts";
export type { CredentialRequestOptions, PasswordCredentialData } from "./credentials.ts";
export { CredentialType, StorageAreaName } from "./enums.ts";
export { localStorage, projectStorage, sessionStorage, Storage, StorageScope, syncStorage } from "./storage.ts";
export type { StorageItemChange, StorageListener } from "./storage.ts";
