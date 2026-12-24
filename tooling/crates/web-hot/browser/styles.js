// The styles of a page's modules. A style is in the page as soon as its module runs, so what mounts can be measured,
// and the styles stand in the order a build would give them: that of the modules, each after all that it imports.

/** The style element of each module that has one, those of modules that nothing imports now included. */
const elements = new Map();
/** The modules the page reached when its styles were last put in order. */
let reached = new Set();

/** Puts the stylesheet of the module `id` in the page, and returns what takes that back. */
export function putStyle({ id, css }) {
  const known = elements.get(id);
  if (known) {
    const { textContent: before, isConnected: isShown } = known;
    known.textContent = css;

    if (!isShown) {
      document.head.append(known);
    }

    return () => {
      known.textContent = before;

      if (!isShown) {
        known.remove();
      }
    };
  }

  const style = document.createElement("style");
  style.dataset.webHot = id;
  style.textContent = css;
  document.head.append(style);
  elements.set(id, style);
  return () => {
    style.remove();
    elements.delete(id);
  };
}

/** The modules `ids` lead to, in the order they run; `importsOf` gives the ids a module imports. */
function runOrder({ ids, importsOf }) {
  const seen = new Set();
  const order = new Set();
  function follow(id) {
    if (seen.has(id)) {
      return;
    }

    seen.add(id);
    for (const imported of importsOf(id)) {
      follow(imported);
    }

    order.add(id);
  }

  for (const id of ids) {
    follow(id);
  }

  return order;
}

function isBefore({ element, other }) {
  return Boolean(element.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING);
}

/**
 * Puts the styles in the order of the modules, and takes out those of modules the page imports no more. `importsOf`
 * gives the static imports of a module, in order, and `loadsOf` what it may import later, whose styles come after all
 * others, first loaded first.
 */
export function arrangeStyles({ entry, importsOf, loadsOf }) {
  const order = runOrder({
    ids: [entry],
    importsOf
  });
  const reachedNow = runOrder({
    ids: [entry],
    importsOf: id => [...importsOf(id), ...loadsOf(id)]
  });
  const later = [];
  for (const [id, element] of elements) {
    // One the page never reached is loaded by a path that only the running code knows
    const isTaken = reached.has(id) || !element.isConnected;
    const isGone = isTaken && !reachedNow.has(id);
    if (isGone) {
      element.remove();
    } else if (!order.has(id)) {
      later.push(element);
    }
  }

  reached = reachedNow;
  later.sort((element, other) => {
    if (element === other) {
      return 0;
    }

    return isBefore({
      element,
      other
    })
      ? -1
      : 1;
  });
  const wanted = [...[...order].map(id => elements.get(id)).filter(Boolean), ...later];
  let previous;
  for (const element of wanted) {
    const isPlaced =
      element.isConnected &&
      (!previous ||
        isBefore({
          element: previous,
          other: element
        }));
    if (previous && !isPlaced) {
      previous.after(element);
    } else if (!isPlaced) {
      document.head.append(element);
    }

    previous = element;
  }
}
