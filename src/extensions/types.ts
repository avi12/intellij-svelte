import type { JavaClasses } from "#src/bridge/generated/classes.js";
import type { JavaObject } from "#src/bridge/types.js";

import type { ExtensionPoints } from "./generated/extension-points.ts";
import type { ExtensionNeed } from "./needs.ts";
import type { WaitOverride } from "./wait.ts";

// The types an extension is written against. The per-point part is generated
// from the metadata model (`generated/extension-points.ts`); this file is the
// hand-written frame it hangs on.

/** What a method may return: the value, or a promise of it. */
export type MaybePromise<Value> = Value | Promise<Value>;

/** The facts the host sends along with a handle, by the type it stands for (`Projections.kt` writes them). */
export interface HandleProjections {
  readonly "com.intellij.openapi.project.Project": {
    readonly name: string;
    readonly basePath: string | null;
  };
  readonly "com.intellij.openapi.vfs.VirtualFile": {
    readonly name: string;
    readonly path: string;
  };
}

/** The typings of a class: the bridge's generated interface when it has one, else an opaque object of it. */
type ClassTyping<Type extends string> = Type extends keyof JavaClasses ? JavaClasses[Type] : JavaObject<Type>;

/**
 * An object of the IDE the platform passes to a method, live: its methods are bridge calls that answer with a
 * promise, and it can be passed to any other call or answered back. While the IDE waits for the method's answer
 * those calls run on the waiting thread, under its locks. The object is let go of when nothing holds the handle.
 * A class without generated typings is called with `bridge.call({ kind: "method", target, member })`.
 *
 * @example
 * isAvailable: async (file: Handle<"com.intellij.psi.PsiFile">) => (await file.getName()).endsWith(".md")
 */
export type Handle<Type extends string> = ClassTyping<Type> &
  (Type extends keyof HandleProjections ? HandleProjections[Type] : unknown);

/**
 * An object of the IDE an extension answers with: one it was passed, or one a bridge call made or returned. A method
 * that must answer an object and gives none makes the IDE report an error.
 */
export type IdeObject<Type extends string> = ClassTyping<Type>;

declare const TYPE: unique symbol;

/** A collection the platform passes for the method to fill: `add` puts into the IDE's own collection. */
export type OutCollection<Item> = JavaObject<"java.util.Collection"> & {
  add(item: Item): Promise<boolean>;
};

/** An enum constant of the platform: its name. */
export type EnumValue<Type extends string> = string & { readonly [TYPE]?: Type };

/** A `Map` the platform passes or takes. */
export type TaggedMap<Key, Value> = ReadonlyMap<Key, Value>;

/** What the generated file says about one point: the methods an extension must have, may have, and the XML attributes. */
export interface ExtensionPoint<Required extends object, Optional extends object, Attributes extends object> {
  readonly required: Required;
  readonly optional: Optional;
  readonly attributes: Attributes;
}

/** The name of an extension point the IDE has and an extension can implement. */
export type PointName = keyof ExtensionPoints;

/** The methods an extension of a point gives: the abstract ones, and any other the platform lets it override. */
export type ExtensionImplementation<Name extends PointName> = ExtensionPoints[Name]["required"] &
  Partial<ExtensionPoints[Name]["optional"]>;

type AttributesOf<Name extends PointName> = ExtensionPoints[Name]["attributes"];

/** How one method waits for Node; see `docs` of `Wait`. A method left out has the default of its signature. */
export type MethodWaits<Name extends PointName> = {
  readonly [Method in keyof ExtensionImplementation<Name>]?: WaitOverride;
};

/** What an extension may say besides its methods. */
export interface ExtensionOptions<Name extends PointName> {
  /** The id of the extension in logs and `plugin.xml`; by default the file's name. */
  readonly id?: string;
  /** XML attributes of the point's element, such as a tool window's `id`. */
  readonly attributes?: AttributesOf<Name>;
  readonly waits?: MethodWaits<Name>;
  /**
   * What the methods have nothing useful to say without: `["index"]` when they search the project by name, resolve a
   * reference or call `queryIndex`. The names are those of `hasCapability`. Without it the IDE may also call the
   * extension in a project that has no index, because the IDE is still building it or never will. With it, a point that
   * looks at this leaves the extension out there. A method that merely does better with an index asks
   * `hasCapability("index")` instead. A point whose base type always runs without an index refuses `["index"]`.
   *
   * @example
   * export default defineExtension("com.intellij.testCreator", { isAvailable, createTest }, {
   *   attributes: { language: "JavaScript" },
   *   needs: ["index"]
   * });
   */
  readonly needs?: readonly ExtensionNeed[];
}

/** The arguments after the implementation: the options, required when the point has an attribute it cannot do without. */
export type OptionsArgument<Name extends PointName> =
  Partial<AttributesOf<Name>> extends AttributesOf<Name>
    ? [options?: ExtensionOptions<Name>]
    : [options: ExtensionOptions<Name> & { readonly attributes: AttributesOf<Name> }];

/** An extension, as `defineExtension` returns it and the build reads it. */
export interface ExtensionDefinition<Name extends PointName = PointName> {
  readonly point: Name;
  readonly implementation: ExtensionImplementation<Name>;
  readonly options: ExtensionOptions<Name> | undefined;
}
