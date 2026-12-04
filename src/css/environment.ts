import type { HostEnvironment } from "#src/protocol/areas/platform/session.js";

// What the IDE told: its theme and the user's setup. The style engine reads both, for the stylesheets' `@media`
// and for `matchMedia`; what they mean is the engine's to say.

let isDarkTheme = false;
let features = "";
let report: HostEnvironment | undefined;
const listeners = new Set<() => void>();
const warnedFeatures = new Set<string>();

function notifyListeners() {
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Whether the IDE's theme is dark: the one answer both `matchMedia` and the stylesheets' `prefers-color-scheme` read.
 *
 * @returns `true` for a dark theme.
 */
export function isDarkScheme() {
  return isDarkTheme;
}

/**
 * Records the IDE's theme and tells what listens (the styler re-resolves every element); a repeat tells nobody.
 *
 * @param isDark - Whether the theme is dark.
 * @returns Whether the theme changed.
 */
export function setDarkScheme(isDark: boolean) {
  const hasChanged = isDark !== isDarkTheme;
  isDarkTheme = isDark;

  if (hasChanged) {
    notifyListeners();
  }

  return hasChanged;
}

/**
 * Calls `listener` whenever the theme or a feature of the setup changes.
 *
 * @param listener - What runs.
 * @returns What stops listening.
 */
export function onEnvironmentChange(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The host's last `environmentChanged` payload, which the style engine reads for itself.
 *
 * @example
 *   const latest = hostReport();
 */
export function hostReport() {
  return report;
}

/**
 * Records the setup the host reported and tells what listens (the styler re-resolves every element); a repeat
 * tells nobody.
 *
 * @param environment - The host's `environmentChanged` payload.
 * @returns Whether anything changed.
 */
export function setHostEnvironment(environment: HostEnvironment) {
  // The UI language restyles nothing
  const next = JSON.stringify({
    ...environment,
    locale: ""
  });
  const hasChanged = next !== features;
  report = environment;
  features = next;

  if (hasChanged) {
    notifyListeners();
  }

  return hasChanged;
}

/**
 * Says once that the IDE cannot answer a media feature on this platform, so a query on it matches nothing.
 *
 * @param name - The media feature, as a query writes it.
 */
export function warnUnknownFeature(name: string) {
  if (warnedFeatures.has(name)) {
    return;
  }

  warnedFeatures.add(name);
  console.warn(
    `intellij-svelte: the IDE cannot answer the media feature "${name}" on this platform; a query on it matches nothing`
  );
}
