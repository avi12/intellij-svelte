import type { Project } from "#src/bridge/generated/com/intellij/openapi/project/Project.js";
import type { VirtualFile } from "#src/bridge/generated/com/intellij/openapi/vfs/VirtualFile.js";
import { bridge, currentProject } from "#src/bridge/index.js";
import { ExtensionPointArea } from "#src/manifest/declarative.js";
import { pluginInfo } from "#src/web-apis/runtime/environment/plugin-info.js";

import type { PointType } from "./point-type.ts";

const EXTENSION_POINT_NAME = "com.intellij.openapi.extensions.ExtensionPointName";

/** What each `PointType` is in TypeScript. */
interface PointValues {
  string: string;
  boolean: boolean;
  int: number;
  double: number;
  "string[]": string[];
  project: Project;
  file: VirtualFile;
  void: undefined;
}

/** One parameter of a method; the name is what the generated interface calls it. */
export interface PointParameter {
  readonly name: string;
  readonly type: Exclude<PointType, typeof PointType.VOID>;
}

/** One method an implementation of the point has. */
export interface PointMethod {
  /** In the order they are passed. */
  readonly parameters?: readonly PointParameter[];
  /** `PointType.VOID` when left out. */
  readonly returns?: PointType;
}

/** What `<name>.point.ts` says about the point other plugins extend. */
export interface ExtensionPointOptions {
  /** The short name: other plugins register under `<name implementation="..."/>`, in your plugin id's namespace. */
  readonly name: string;
  /** One set of implementations for the IDE (the default), or one per project. */
  readonly area?: ExtensionPointArea;
  /** What each implementation has, by method name. */
  readonly methods: Readonly<Record<string, PointMethod>>;
}

type ParameterValues<Parameters extends readonly PointParameter[]> = {
  -readonly [Index in keyof Parameters]: Parameters[Index] extends PointParameter
    ? PointValues[Parameters[Index]["type"]]
    : never;
};

type ArgumentsOf<Method> = Method extends { readonly parameters: infer Parameters extends readonly PointParameter[] }
  ? ParameterValues<Parameters>
  : [];

type ResultOf<Method> = Method extends { readonly returns: infer Result extends PointType }
  ? PointValues[Result]
  : undefined;

/** An implementation another plugin registered, as Node calls it: every method runs in the IDE and is awaited. */
export type PointImplementation<Methods extends ExtensionPointOptions["methods"]> = {
  readonly [Name in keyof Methods]: (...args: ArgumentsOf<Methods[Name]>) => Promise<ResultOf<Methods[Name]>>;
};

async function extensionsOf<Implementation>({ name, area }: ExtensionPointOptions) {
  const point = await bridge.call<object>({
    kind: "static",
    class: EXTENSION_POINT_NAME,
    member: "create",
    args: [`${pluginInfo().id}.${name}`]
  });
  try {
    return await bridge.call<Implementation[]>({
      kind: "method",
      target: point,
      member: "getExtensionList",
      args: area === ExtensionPointArea.PROJECT ? [await currentProject()] : []
    });
  } finally {
    bridge.release(point);
  }
}

/**
 * An extension point of your own, for other plugins to implement: export it as `point` from `<name>.point.ts`. The
 * build writes its Java interface, `<your plugin id>.<Name>`, and declares it in `plugin.xml`.
 *
 * @example
 *   export const point = defineExtensionPoint({ name: "greeter", methods: { greet: { returns: PointType.STRING } } });
 *   const greeters = await point.extensions();
 *   const greetings = await Promise.all(greeters.map(greeter => greeter.greet()));
 * @see https://plugins.jetbrains.com/docs/intellij/plugin-extension-points.html
 */
export function defineExtensionPoint<const Options extends ExtensionPointOptions>(options: Options) {
  return {
    ...options,
    /** The implementations registered now; ask again rather than keep them, as plugins come and go. */
    async extensions() {
      return extensionsOf<PointImplementation<Options["methods"]>>(options);
    }
  };
}
