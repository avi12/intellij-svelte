// What a host posts to a page right after opening it (a VS Code web view lets it go at the window's `load`) arrives
// before the page's entry has run and added its listener, since `dev` imports the entry after that. The messages are
// held from the moment this module runs and handed to the page once the entry has run, or has failed to.

const held = [];
let isHolding = typeof window !== "undefined";

function hold(event) {
  if (!isHolding) {
    return;
  }

  event.stopImmediatePropagation();
  held.push(event);
}

if (isHolding) {
  window.addEventListener("message", hold, true);
}

/** Hands the held messages to the page, in the order they came, and holds no more. Calling it again does nothing. */
export function releaseMessages() {
  if (!isHolding) {
    return;
  }

  isHolding = false;
  window.removeEventListener("message", hold, true);
  for (const { data, origin, lastEventId, source, ports } of held.splice(0)) {
    window.dispatchEvent(
      new MessageEvent("message", {
        data,
        origin,
        lastEventId,
        source,
        ports: [...ports]
      })
    );
  }
}
