import { mountOnTree } from "#src/dom/document.js";
import { createOpsHost } from "#src/renderer/ops-host.js";

const host = createOpsHost({
  send() {},
  schedule: flush => queueMicrotask(flush)
});

/** A place to draw a component, on a tree that nothing shows. */
export function createSurface() {
  const target = host.renderer.createFragment();
  // The first mount installs the document that a component is drawn on
  mountOnTree({
    component: () => ({}),
    props: {},
    renderer: host.renderer,
    target
  });
  return target;
}
