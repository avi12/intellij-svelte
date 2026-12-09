// Extension shims: implementing any extension point of the IDE in TypeScript.
// `defineExtension` is written in `<name>.extension.ts`; the generated entry
// attaches `extensionsFeature` for the plugin's extensions.

export { defineExtension } from "./define.ts";
export { extensionsFeature } from "./runtime.ts";
export type { ExtensionBinding } from "./runtime.ts";
export type {
  EnumValue,
  ExtensionDefinition,
  ExtensionImplementation,
  ExtensionOptions,
  Handle,
  IdeObject,
  MaybePromise,
  OutCollection,
  PointName,
  TaggedMap
} from "./types.ts";
