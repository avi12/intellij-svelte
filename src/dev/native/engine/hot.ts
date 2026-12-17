import * as protocol from "#src/dev/native/protocol.js";
import type { RuntimeMessage } from "#src/dev/native/protocol.js";

/** A callback of `import.meta.hot.accept`, given the new version of the module. */
type AcceptCallback = (module: unknown) => unknown;
/** A callback of `import.meta.hot.dispose`, given the data the next version reads. */
type DisposeCallback = (data: Record<string, unknown>) => unknown;

/** What one version of a module registered through its `import.meta.hot`. */
export interface HotRegistrations {
  accepts: AcceptCallback[];
  /** The callbacks that take a dependency's updates, by its id. */
  dependencyAccepts: Map<string, AcceptCallback[]>;
  disposes: DisposeCallback[];
}

/**
 * The `import.meta.hot` of one version of a module.
 *
 * @param options - The module's id, where this version's callbacks go, the data that outlives versions, and the
 *   way to the server.
 * @returns The object a module reads as `import.meta.hot`.
 * @example
 *   meta.hot = createHotContext({ id, registrations, data, send });
 */
export function createHotContext({
  id,
  registrations,
  data,
  send
}: {
  id: string;
  registrations: HotRegistrations;
  data: Record<string, unknown>;
  send: (message: RuntimeMessage) => void;
}) {
  function acceptDependency({ dependency, callback }: { dependency: string; callback: AcceptCallback }) {
    const callbacks = registrations.dependencyAccepts.get(dependency) ?? [];
    registrations.dependencyAccepts.set(dependency, [...callbacks, callback]);
    send({
      type: protocol.NativeMessageType.ACCEPTS,
      id,
      dependency
    });
  }

  return {
    data,
    /** Takes the module's own updates, or those of the dependencies named first, as in Vite. */
    accept(target?: AcceptCallback | string | readonly string[], callback: AcceptCallback = () => {}) {
      if (typeof target === "string") {
        acceptDependency({
          dependency: target,
          callback
        });
        return;
      }

      if (typeof target === "object") {
        // As in Vite, the callback gets one entry per dependency, filled for the one that changed.
        for (const dependency of target) {
          acceptDependency({
            dependency,
            callback: module => callback(target.map(other => (other === dependency ? module : undefined)))
          });
        }

        return;
      }

      // Kept even when it does nothing: a registration is how the runtime knows the module accepts itself
      registrations.accepts.push(target ?? callback);

      send({
        type: protocol.NativeMessageType.ACCEPTS,
        id
      });
    },
    dispose(dispose: DisposeCallback) {
      registrations.disposes.push(dispose);
    },
    invalidate() {
      send({
        type: protocol.NativeMessageType.INVALIDATE,
        id
      });
    }
  };
}
