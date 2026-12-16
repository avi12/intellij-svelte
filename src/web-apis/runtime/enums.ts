// The closed sets of chrome.runtime, chrome.management, IdleDetector and chrome.proxy, which `intellij-svelte/enums` hands plugins.

/** Why `runtime.onInstalled` fires. */
export const OnInstalledReason = {
  INSTALL: "install",
  UPDATE: "update"
} as const;

/** One of `OnInstalledReason`'s values. */
export type OnInstalledReason = (typeof OnInstalledReason)[keyof typeof OnInstalledReason];

/** The systems `navigator.userAgentData.platform` names, as browsers spell them. */
export const UserAgentPlatform = {
  MACOS: "macOS",
  WINDOWS: "Windows",
  LINUX: "Linux"
} as const;

/** One of `UserAgentPlatform`'s values. */
export type UserAgentPlatform = (typeof UserAgentPlatform)[keyof typeof UserAgentPlatform];

/** The processor families of the `architecture` hint. */
export const CpuArchitecture = {
  ARM: "arm",
  X86: "x86"
} as const;

/** One of `CpuArchitecture`'s values. */
export type CpuArchitecture = (typeof CpuArchitecture)[keyof typeof CpuArchitecture];

/** How a plugin got into the IDE: `OTHER` is one the IDE ships with (bundled). */
export const ExtensionInstallType = {
  DEVELOPMENT: "development",
  NORMAL: "normal",
  OTHER: "other"
} as const;

/** One of `ExtensionInstallType`'s values. */
export type ExtensionInstallType = (typeof ExtensionInstallType)[keyof typeof ExtensionInstallType];

/** What happened to another plugin, as `management`'s events tell it. */
export const PluginChange = {
  INSTALLED: "installed",
  UNINSTALLED: "uninstalled",
  ENABLED: "enabled",
  DISABLED: "disabled"
} as const;

/** One of `PluginChange`'s values. */
export type PluginChange = (typeof PluginChange)[keyof typeof PluginChange];

/** An `IdleDetector`'s `userState`: whether the user is typing or clicking in the IDE. */
export const UserIdleState = {
  ACTIVE: "active",
  IDLE: "idle"
} as const;

/** One of `UserIdleState`'s values. */
export type UserIdleState = (typeof UserIdleState)[keyof typeof UserIdleState];

/** The proxy the IDE is set to use; `AUTO_DETECT` follows the system's settings. */
export const ProxyMode = {
  DIRECT: "direct",
  AUTO_DETECT: "auto_detect",
  PAC_SCRIPT: "pac_script",
  FIXED_SERVERS: "fixed_servers"
} as const;

/** One of `ProxyMode`'s values. */
export type ProxyMode = (typeof ProxyMode)[keyof typeof ProxyMode];

/** The protocol of a proxy server. */
export const ProxyScheme = {
  HTTP: "http",
  SOCKS5: "socks5"
} as const;

/** One of `ProxyScheme`'s values. */
export type ProxyScheme = (typeof ProxyScheme)[keyof typeof ProxyScheme];

/** Who may change a setting: a plugin never changes the IDE's proxy. */
export const LevelOfControl = {
  NOT_CONTROLLABLE: "not_controllable"
} as const;

/** One of `LevelOfControl`'s values. */
export type LevelOfControl = (typeof LevelOfControl)[keyof typeof LevelOfControl];
