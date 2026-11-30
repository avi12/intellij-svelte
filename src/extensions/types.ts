import type { ExtensionPoints } from "./generated/extension-points.ts";
import type { WaitOverride } from "./policy/wait.ts";

// The types an extension is written against. The per-point part is generated
// from the metadata model (`generated/extension-points.ts`); this file is the
// hand-written frame it hangs on.

declare const TYPE: unique symbol;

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

/**
 * An object of the IDE that cannot cross by value: the extension receives it and can pass it back, nothing more
 * until the bridge lets it call into it. `Type` is the class the platform declares for it.
 */
export type Handle<Type extends string> = {
  readonly $handle: number;
  readonly class: string;
  readonly [TYPE]?: Type;
} & (Type extends keyof HandleProjections ? HandleProjections[Type] : unknown);

/** An enum constant the platform passes: its name and the class it belongs to. */
export interface EnumValue<Type extends string> {
  readonly $enum: string;
  readonly class: string;
  readonly [TYPE]?: Type;
}

/** A `Map` the platform passes: its entries, as the bridge encodes maps. */
export interface TaggedMap<Key, Value> {
  readonly $map: readonly (readonly [Key, Value])[];
}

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
