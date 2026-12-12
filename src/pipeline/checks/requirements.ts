import { JCEF_MODULE, TERMINAL_PLUGIN } from "#src/pipeline/host/host-contract.js";

/**
 * The IDE plugins and modules a component of the library needs, by where the
 * component lives. The build asks the bundle which modules the plugin reaches
 * (what tree shaking dropped is not reached), so an author who never uses a
 * `WebView` does not depend on the browser, and one who does never has to know it.
 */
const COMPONENT_REQUIREMENTS: readonly {
  module: string;
  plugin: string;
  /** The host compiles against the plugin's classes (a bundled plugin of `gradle.properties`). */
  isCompiledAgainst?: boolean;
}[] = [
  {
    module: "/terminal/terminal.js",
    plugin: TERMINAL_PLUGIN,
    isCompiledAgainst: true
  },
  {
    module: "/components/display/WebView.svelte",
    plugin: JCEF_MODULE
  },
  {
    module: "/web-apis/offscreen/offscreen.js",
    plugin: JCEF_MODULE
  },
  {
    module: "/web-apis/picture-in-picture/document-picture-in-picture.js",
    plugin: JCEF_MODULE
  }
];

/**
 * Names what the plugin must depend on beyond the platform.
 *
 * @param moduleIds - The modules the plugin's bundle holds.
 * @returns The ids of the plugins and modules those components need, once each.
 */
export function requiredPlugins(moduleIds: readonly string[]) {
  const normalised = moduleIds.map(id => id.replaceAll("\\", "/"));
  return [
    ...new Set(
      COMPONENT_REQUIREMENTS.filter(({ module }) => normalised.some(id => id.endsWith(module))).map(
        ({ plugin }) => plugin
      )
    )
  ];
}

/**
 * Names the IDE plugins the host must compile against for what the bundle reaches.
 *
 * @param moduleIds - The modules the plugin's bundle holds.
 * @returns The ids of those plugins, once each.
 * @example
 *   const bundled = compiledPlugins(moduleIds); // ["org.jetbrains.plugins.terminal"] once the terminal is imported
 */
export function compiledPlugins(moduleIds: readonly string[]) {
  const required = new Set(requiredPlugins(moduleIds));
  return COMPONENT_REQUIREMENTS.filter(
    ({ plugin, isCompiledAgainst }) => isCompiledAgainst === true && required.has(plugin)
  ).map(({ plugin }) => plugin);
}

/** The module that loads the devices addon, which a bundle holds only when the plugin imports the devices. */
const DEVICES_LOADER = /\/web-apis\/devices\/addon\/load\.[jt]s$/u;

/**
 * Whether a bundle touches the machine's devices, so the plugin has to ship their addon.
 *
 * @param moduleIds - The modules the plugin's bundle holds.
 * @example
 *   const isShipped = isDevicesAddonNeeded(moduleIds);
 */
export function isDevicesAddonNeeded(moduleIds: readonly string[]) {
  return moduleIds.some(id => DEVICES_LOADER.test(id.replaceAll("\\", "/")));
}

/** The module that loads the GPU addon, which a bundle holds only when the plugin imports WebGPU. */
const GPU_LOADER = /\/web-apis\/gpu\/addon\/load\.[jt]s$/u;

/**
 * Whether a bundle uses WebGPU, so the plugin has to ship its addon.
 *
 * @param moduleIds - The modules the plugin's bundle holds.
 * @example
 *   const isShipped = isGpuAddonNeeded(moduleIds);
 */
export function isGpuAddonNeeded(moduleIds: readonly string[]) {
  return moduleIds.some(id => GPU_LOADER.test(id.replaceAll("\\", "/")));
}
