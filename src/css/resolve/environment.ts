import type { HostEnvironment } from "#src/protocol/areas/platform/session.js";

/** What the IDE says about the user's setup beyond the theme; each has the answer of a plain desktop until told. */
export interface HostFeatures {
  readonly isReducedMotion: boolean;
  readonly contrast: "no-preference" | "more" | "less" | "custom";
  readonly isReducedTransparency: boolean;
  readonly isForcedColors: boolean;

  /** The IDE's UI scale: device pixels per CSS pixel (`resolution`). */
  readonly scale: number;
  readonly hover: "hover" | "none";
  readonly anyHover: "hover" | "none";
  readonly pointer: "fine" | "coarse" | "none";
  readonly anyPointer: "fine" | "coarse" | "none";
  readonly update: "fast" | "slow" | "none";
  readonly scripting: "enabled" | "initial-only" | "none";
  readonly displayMode: "browser" | "minimal-ui" | "standalone" | "fullscreen";

  /** Bits per color channel (`color`). */
  readonly colorBits: number;

  /** The media features the IDE could not answer: a query on one matches nothing, and the first says so. */
  readonly unknown: ReadonlySet<string>;
}

/** What a `@media` query asks about: the IDE's look and setup, and the size of the surface the element is in. */
export interface MediaEnvironment extends HostFeatures {
  readonly isDark: boolean;
  /** In CSS pixels (the IDE's scale taken out). */
  readonly width: number;
  readonly height: number;
}

/** The answers of a desktop with no accessibility setting on and a 100% scale. */
export const DEFAULT_HOST_FEATURES: HostFeatures = {
  isReducedMotion: false,
  contrast: "no-preference",
  isReducedTransparency: false,
  isForcedColors: false,
  scale: 1,
  hover: "hover",
  anyHover: "hover",
  pointer: "fine",
  anyPointer: "fine",
  update: "fast",
  scripting: "enabled",
  displayMode: "standalone",
  colorBits: 8,
  unknown: new Set()
};

let isDarkTheme = false;
let features = DEFAULT_HOST_FEATURES;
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
 * The features of the user's setup: the one answer both `matchMedia` and the stylesheets' `@media` read. Until the
 * host reports them they are the desktop defaults.
 *
 * @returns The features.
 */
export function hostFeatures() {
  return features;
}

/**
 * Reads what the host reported into the features the evaluator asks about.
 *
 * @param environment - The host's `environmentChanged` payload.
 * @returns The features, with the ones the platform could not answer named in `unknown`.
 */
function featuresFromEnvironment(environment: HostEnvironment) {
  const unknown = new Set<string>();
  const defaults = DEFAULT_HOST_FEATURES;
  // A feature the host answered with `null` is unknown: its default stays, and the name goes in `unknown`.
  function ask<Value>({ value, name, fallback }: { value: Value | null; name: string; fallback: Value }) {
    if (value === null) {
      unknown.add(name);
      return fallback;
    }

    return value;
  }

  const motion = ask({
    value: environment.reducedMotion,
    name: "prefers-reduced-motion",
    fallback: "no-preference"
  });
  const transparency = ask({
    value: environment.reducedTransparency,
    name: "prefers-reduced-transparency",
    fallback: "no-preference"
  });
  return {
    isReducedMotion: motion === "reduce",
    contrast: ask({
      value: environment.contrast,
      name: "prefers-contrast",
      fallback: defaults.contrast
    }),
    isReducedTransparency: transparency === "reduce",
    isForcedColors:
      ask({
        value: environment.forcedColors,
        name: "forced-colors",
        fallback: "none"
      }) === "active",
    scale: environment.scale,
    hover: ask({
      value: environment.hover,
      name: "hover",
      fallback: defaults.hover
    }),
    anyHover: ask({
      value: environment.anyHover,
      name: "any-hover",
      fallback: defaults.anyHover
    }),
    pointer: ask({
      value: environment.pointer,
      name: "pointer",
      fallback: defaults.pointer
    }),
    anyPointer: ask({
      value: environment.anyPointer,
      name: "any-pointer",
      fallback: defaults.anyPointer
    }),
    update: ask({
      value: environment.update,
      name: "update",
      fallback: defaults.update
    }),
    scripting: ask({
      value: environment.scripting,
      name: "scripting",
      fallback: defaults.scripting
    }),
    displayMode: ask({
      value: environment.displayMode,
      name: "display-mode",
      fallback: defaults.displayMode
    }),
    colorBits: ask({
      value: environment.colorBits,
      name: "color",
      fallback: defaults.colorBits
    }),
    unknown
  };
}

/**
 * Records the setup the host reported and tells what listens (the styler re-resolves every element); a repeat
 * tells nobody.
 *
 * @param environment - The host's `environmentChanged` payload.
 * @returns Whether anything changed.
 */
export function setHostEnvironment(environment: HostEnvironment) {
  report = environment;
  const next = featuresFromEnvironment(environment);
  const hasChanged =
    JSON.stringify({
      ...next,
      unknown: [...next.unknown]
    }) !==
    JSON.stringify({
      ...features,
      unknown: [...features.unknown]
    });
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
