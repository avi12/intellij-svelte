// What a CSS module's import gives: one object for as long as the page lives, which reads the names of the newest
// version. A component that reads a name in its markup reads it again when the stylesheet changes it, with no update
// of the component, so its state stays.

/**
 * `names` are the exports of this version, and `bind` gives its named exports the values of whichever names it is
 * passed; `createSubscriber` is Svelte's own.
 */
export function cssModule({ hot, createSubscriber, names, bind }) {
  const data = hot.data;
  if (!data.styles) {
    const subscribe = createSubscriber(update => {
      data.update = update;
      return () => {
        data.update = undefined;
      };
    });
    data.styles = new Proxy(
      {},
      {
        get(_, name) {
          subscribe();
          return data.names[name];
        },
        has: (_, name) => name in data.names,
        ownKeys() {
          subscribe();
          return Object.keys(data.names);
        },
        getOwnPropertyDescriptor: (_, name) => Object.getOwnPropertyDescriptor(data.names, name)
      }
    );
  }

  data.names = names;
  // Whoever imported an earlier version holds its bindings
  data.binds ??= [];
  data.binds.push(bind);
  for (const assign of data.binds) {
    assign(names);
  }

  data.update?.();
  return data.styles;
}
