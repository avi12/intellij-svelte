/**
 * What a project may not have right now, in any IDE. Code asks "does this project have it now?", never which product it
 * runs in. A new capability is one row here and one source in the host's `capabilities/CapabilitySource.kt`.
 */
export const Capability = {
  /** The project's index: absent while it is built, and for good in a project that never gets one. */
  INDEX: "index",
  /** The IDE's built-in browser (JCEF), which `<WebView>` and the hidden pages show their content in. */
  BROWSER: "browser",
  /** The IDE's terminal. */
  TERMINAL: "terminal"
} as const;

/** One of the {@link Capability} names; the plain string, such as `"index"`, is as good. */
export type Capability = (typeof Capability)[keyof typeof Capability];
