// What the generated plugin.xml and the bundle must agree on with the Kotlin
// host: its class names and where it looks for the bundle. Named once here;
// a class only one entrypoint kind declares is named by that kind.

/** The package the host's sources are written in; a built host has one of its own below it (`host_project/namespace.rs`). */
export const HOST_PACKAGE = "com.avi12.intellijsvelte";

/** The full name of a class of the host, from its name inside the host package (`surface.HostAction`). */
export function hostClass(name: string) {
  return `${HOST_PACKAGE}.${name}`;
}

/** The host class every plugin declares, whatever its entrypoints: it opens the surface a development run names. */
export const DEV_SURFACE_OPENER_CLASS = hostClass("surface.DevSurfaceOpener");

/** The name plugins import this package by, in the generated entry. */
export const PACKAGE_NAME = "intellij-svelte";

/** The bundle, relative to the folder of the plugin inside the IDE. */
export const BUNDLE_DIRECTORY = "app";
export const BUNDLE_FILE = "main.mjs";
/** Beside it in a development run: what the host runs after the app's process ended, until an edit (`NodeProcess.kt`). */
export const DEV_REVIVE_FILE = "revive.mjs";
/**
 * Beside it: written by an app that ended because `prepare` moved the run to another copy of the framework (a linked
 * checkout), so the revive starts the app again at once instead of at the next edit.
 */
export const DEV_FRAMEWORK_MOVED_FILE = "framework-moved";

/**
 * Beside the development entry: the manifest as the last `prepare` read it. The IDE reads a plugin's descriptor only
 * as it loads it, so `runtime` and `management` read an edit from here (`src/web-apis/runtime/plugin-info.ts`).
 */
export const DEV_MANIFEST_FILE = "manifest.json";

/**
 * Beside the development entry, present while the IDE runs a host that cannot take the latest build's wire: the
 * development server keeps the app on its last build until the file goes (`host-hot`'s `session/hold.rs`).
 */
export const DEV_HELD_FILE = "held-app.txt";

/**
 * Beside the status file: the protocol version the host answered an app with when it refused it. `host-hot`
 * reports it as the version the IDE runs until its next swap, so no app is started against a host it would refuse.
 */
export const DEV_HOST_SEEN_FILE = "host-seen.txt";

/** Set by the host on an app that takes over what the one before it showed: that process's id. */
export const UI_KEPT_ENV = "INTELLIJ_SVELTE_UI_KEPT";
/** Set by the development server to that file. */
export const DEV_MANIFEST_ENV = "INTELLIJ_SVELTE_MANIFEST";

/** The folder of the project whose files ship beside the bundle as they are, and where `runtime.getURL` finds them. */
export const PUBLIC_DIRECTORY = "public";
/** The folder of the files the sources import: an import of one is its path where the plugin runs. */
export const ASSETS_DIRECTORY = "assets";
/** Set by the development server to the project's public folder: a run from source has no bundle to sit beside. */
export const PUBLIC_ENV = "INTELLIJ_SVELTE_PUBLIC";
/** The resource the host reads its per-plugin values from. */
export const HOST_PROPERTIES_FILE = "intellij-svelte.properties";

/** The keys of that resource every plugin sets; an entrypoint kind adds its own through `hostProperties`. */
export const HostProperty = {
  NOTIFICATION_GROUP: "notificationGroup",
  /** The group of notifications that stay until dismissed (`requireInteraction: true`). */
  STICKY_NOTIFICATION_GROUP: "notificationGroupSticky",
  /** `true` when the config says `bridge: { allowInternal: true }`: the bridge then calls @ApiStatus.Internal members. */
  BRIDGE_ALLOW_INTERNAL: "bridge.allowInternal",
  ACTIVE_WHEN: "activeWhen",
  /** The Marketplace product code of a paid plugin, from `manifest.productDescriptor`. */
  PRODUCT_CODE: "productCode"
} as const;
export const PLUGIN_XML_FILE = "META-INF/plugin.xml";
export const PLATFORM_MODULE = "com.intellij.modules.platform";

/**
 * Stands for the plugin's id in a `plugin.xml` extension a kind writes, where an id must be the plugin's own (a
 * language, a provider id); the descriptor puts the id in its place.
 */
export const PLUGIN_ID_TOKEN = "@plugin-id@";

/** The id of the group a plugin's sticky notifications belong to, from the plugin's id. */
export function stickyNotificationGroupId(pluginId: string) {
  return `${pluginId}.sticky`;
}

/** The version control of the IDE: a plugin with a check-in handler needs it, and the build declares it. */
export const VCS_MODULE = "com.intellij.modules.vcs";

/** The IDE's coverage: a plugin with a run type that has `coverage` depends on it, for "Run with Coverage". */
export const COVERAGE_MODULE = "com.intellij.modules.coverage";

/**
 * The IDE's Search Everywhere, two content modules of the platform with class loaders of their own: a plugin whose
 * classes extend theirs names them in `<dependencies>`, as no `<depends>` makes their classes visible.
 */
export const SEARCH_EVERYWHERE_MODULES = [
  "intellij.platform.searchEverywhere",
  "intellij.platform.searchEverywhere.frontend"
] as const;

/** The IDE's test results tree, a bundled plugin of its own; a plugin with test runs depends on it optionally. */
export const TEST_RUNNER_MODULE = "com.intellij.platform.testRunner";

/**
 * The IDE's browser. A plugin that shows a `WebView` depends on it optionally: an IDE without one (Android Studio)
 * still loads the plugin, and the view says why it is empty.
 */
export const JCEF_MODULE = "com.intellij.modules.jcef";

/**
 * The IDE's terminal. A plugin that imports `intellij-svelte/terminal` depends on it optionally, and its host compiles
 * against it (`host/build.gradle.kts` picks `src/terminal` then): a plugin that never imports it never needs it.
 */
export const TERMINAL_PLUGIN = "org.jetbrains.plugins.terminal";

/** The Gradle property that marks a development run: the host then opens the first tool window of the loaded descriptor. */
export const OPEN_SURFACE_PROPERTY = "intellij.svelte.open";
/** The host project's resources folder, from which a development run applies an edited theme live. */
export const RESOURCES_PROPERTY = "intellij.svelte.resources";
/**
 * Beside the host's properties in a development run: the descriptor's contributions the host registers itself
 * (`tooling/crates/toolchain/src/descriptor/contribution.rs`), read by `host/.../dev/contributions/DevContributions.kt`.
 */
export const DEV_CONTRIBUTIONS_FILE = "intellij-svelte-dev.json";
/** The empty descriptor the optional dependencies the build adds name (the platform requires one), in META-INF. */
export const OPTIONAL_DESCRIPTOR = "intellij-svelte-optional.xml";
/** The folder through which a development run tells the sandbox IDE's host to apply changed files. */
export const HOTSWAP_PROPERTY = "intellij.svelte.hotswap";
/** The hot-swap agent the sandbox IDE of a development run is started with (`tooling/crates/hotswap-agent`). */
export const HOTSWAP_AGENT_PROPERTY = "intellij.svelte.hotswapAgent";
/** The folder of the one test IDE of `dev --sandbox` (`src/pipeline/environment/test-ide.ts`). */
export const TEST_IDE_PROPERTY = "intellij.svelte.testIde";
/**
 * In the jar of a development run: the properties above, which an IDE the plugin joins (your own, or a test IDE another
 * plugin started) was not started with (`host/.../dev/exchange/DevProperties.kt`).
 */
export const DEV_ATTACH_FILE = "intellij-svelte-attach.properties";

/** The Gradle property listing the plugins of `declarative.depends`, which `host/build.gradle.kts` compiles against. */
export const PLUGIN_DEPENDENCIES_PROPERTY = "pluginDependencies";

/** Where the host project holds the plugin's own Java code (`java` in the config); `host/build.gradle.kts` reads it. */
export const USER_CODE_FOLDER = "src/user";

/** The names in `USER_CODE_FOLDER`. */
export const UserCodeEntry = {
  DEPENDENCIES: "dependencies.txt",
  REPOSITORIES: "repositories.txt",
  JARS: "jars",
  SOURCES: "sources"
} as const;

/** Where the host's `userClassPath` task writes, in the host project. */
export const USER_OUTPUT_FOLDER = ".intellijPlatform/java";

/** The names in `USER_OUTPUT_FOLDER`. */
export const UserOutput = {
  CLASS_PATH: "classpath.txt",
  TYPED_JARS: "typed.txt",
  MODEL: "model.json",
  STAMP: "stamp"
} as const;

/** The list of jars a development host loads the plugin's Java code from. */
export const USER_CLASSPATH_FILE = `${USER_OUTPUT_FOLDER}/${UserOutput.CLASS_PATH}`;

/** The property that names `USER_CLASSPATH_FILE` to a development host (`bridge/resolve/UserClassPath.kt`). */
export const USER_CLASSPATH_PROPERTY = "intellij.svelte.java";

/** Starts the error of a build whose Java or Kotlin code did not compile or resolve. */
export const USER_CODE_FAILURE = "Your Java or Kotlin code did not build";

/** The file at a project's root that configures the plugin. */
export const CONFIG_FILE = "intellij-svelte.config.ts";
