import { call } from "#src/bridge/calls/call.js";
import type { Topic } from "#src/bridge/types.js";

import { CLASS_META, pickDescriptor } from "./class-meta.ts";

const TOPIC_MEMBER = "TOPIC";
const CONSTRUCTOR_MEMBER = "new";

/**
 * The object of a Java class for the typed layer: each static method and the constructor (`new`) is a call, and
 * `TOPIC` is the class's listener topic, when it has one. The generated typings call this; a plugin rarely needs to.
 *
 * @example
 * const FileEditorManager = javaClass<{ getInstance(project: object): Promise<object> }>({
 *   className: "com.intellij.openapi.fileEditor.FileEditorManager",
 *   descriptors: { getInstance: ["(Lcom/intellij/openapi/project/Project;)Lcom/intellij/openapi/fileEditor/FileEditorManager;"] }
 * });
 *
 * @param options - `className`, the full name like `com.intellij.openapi.project.Project`; `descriptors`, the JVM
 * descriptors of each static (and `new`), so a call names its overload exactly; `topic`, the class's listener topic.
 * @returns An object with the class's statics, typed by the caller.
 */
export function javaClass<Statics extends object>({
  className,
  descriptors = {},
  topic
}: {
  className: string;
  descriptors?: Readonly<Record<string, readonly string[]>>;
  topic?: Topic<unknown>;
}) {
  const meta = {
    className,
    descriptors,
    ...(topic !== undefined && {
      topic
    })
  };
  return new Proxy(
    {},
    {
      get(_target, property) {
        if (property === CLASS_META) {
          return meta;
        }

        if (typeof property !== "string" || property === "then" || property === "toJSON") {
          return undefined;
        }

        const isTopic = property === TOPIC_MEMBER && topic !== undefined;
        if (isTopic) {
          return topic;
        }

        return (...args: unknown[]) => {
          const descriptor = pickDescriptor({
            descriptors: descriptors[property],
            argumentCount: args.length
          });
          const shared = {
            args,
            ...(descriptor !== undefined && {
              descriptor
            })
          };
          return call(
            property === CONSTRUCTOR_MEMBER
              ? {
                  kind: "new",
                  class: className,
                  ...shared
                }
              : {
                  kind: "static",
                  class: className,
                  member: property,
                  ...shared
                }
          );
        };
      }
    }
  ) as Statics;
}
