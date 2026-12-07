// A development run may need to know which surface a component is mounted for, to give it back what the user changed
// when the plugin starts again. It installs the wrapper under this name, which outlives a rebuilt framework.

const SURFACE_MOUNT = Symbol.for("intellij-svelte.surface-mount");

type MountWrapper = <T>(options: { surface: string; mount: () => T }) => T;

declare global {
  var intellijSvelteSurfaceMounts: Partial<Record<typeof SURFACE_MOUNT, MountWrapper>> | undefined;
}

/**
 * Has every mount of a surface go through `wrapper` from now on.
 *
 * @example
 *   wrapSurfaceMounts(({ mount }) => mount());
 */
export function wrapSurfaceMounts(wrapper: MountWrapper) {
  globalThis.intellijSvelteSurfaceMounts = { [SURFACE_MOUNT]: wrapper };
}

/**
 * Mounts the component of a surface, through the development run's wrapper when there is one.
 *
 * @example
 *   const instance = mountingSurface({ surface: "Todo", mount: () => mount(Todo, { target }) });
 */
export function mountingSurface<T>(options: { surface: string; mount: () => T }) {
  const wrapper = globalThis.intellijSvelteSurfaceMounts?.[SURFACE_MOUNT];
  return wrapper ? wrapper(options) : options.mount();
}
