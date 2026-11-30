import type { HostState } from "./parts.ts";

// What the host reports about an element that no attribute says: the pointer is on it, it is pressed, it has
// the keyboard focus. The styler writes it when the host's `state` event arrives, the selector matcher reads it.

const EMPTY: ReadonlySet<HostState> = new Set();
const states = new WeakMap<object, ReadonlySet<HostState>>();

/**
 * Records the states the host reported for an element.
 *
 * @param options - The element and the states that hold now.
 */
export function setHostStates({ element, active }: { element: object; active: ReadonlySet<HostState> }) {
  states.set(element, active);
}

/**
 * The states the host last reported for an element.
 *
 * @param element - Any element of the tree.
 * @returns The states, empty when the host reported none.
 */
export function hostStatesOf(element: object) {
  return states.get(element) ?? EMPTY;
}
