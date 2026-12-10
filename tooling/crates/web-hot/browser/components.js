// A component is one object for as long as the page lives. Svelte's wrapper reads the source it was made with, so a
// new version that exported its own wrapper would never reach the instances of the first one, and whatever imported it
// anew would never hear of a later version. Every version therefore exports the first wrapper, and swapping a version
// in points that one at the new component.

/** The versions that ran but are not shown yet, by the `hot.data` of their module. */
const waiting = new Map();

function swap(data) {
  const apply = waiting.get(data);
  waiting.delete(data);
  apply?.();
}

/** Shows the versions that ran without an update of their own: those of a page mounted again. */
export function applyComponents() {
  for (const data of waiting.keys()) {
    swap(data);
  }
}

/** For the client, once every module of an update ran. */
globalThis.webHotApplyComponents = applyComponents;

/**
 * What a version of a component exports. `wrapper` is the one Svelte just made for it and `key` is where Svelte's
 * runtime keeps a wrapper's parts: another copy of the runtime has another key, and starts the component over.
 */
export function keepComponent({ hot, wrapper, key }) {
  const data = hot.data;
  const isFirst = !data.component?.[key];
  data.component = isFirst ? wrapper : data.component;
  const { component } = data;
  component[key].fn = wrapper[key].fn;
  const accept = hot.accept;
  hot.accept = callback => {
    if (!isFirst) {
      // Svelte's own callback, which drops the old styles and renders the newest component
      waiting.set(data, () => callback({ default: component }));
    }

    // Whichever version's callback an update calls, the newest one is swapped in, once
    accept.call(hot, () => swap(data));
  };
  return component;
}
