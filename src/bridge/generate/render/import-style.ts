import path from "node:path";

/** How a generated module names what it imports, which differs inside this package and in a plugin's own project. */
export interface ImportStyle {
  /** The module that exports the `JavaObject` and `Topic` types. */
  readonly typesModule: string;
  /** The module that exports `javaClass`. */
  readonly javaClassModule: string;
  /** The specifier a module (by its path without extension) imports another with. */
  specifierOf(options: { from: string; to: string; isExternal: boolean }): string;
}

/** The checked-in typings: everything is named through the package's own `#src/` alias. */
export const PACKAGE_STYLE: ImportStyle = {
  typesModule: "#src/bridge/types.js",
  javaClassModule: "#src/bridge/typed/java-class.js",
  specifierOf: ({ to }) => `#src/bridge/generated/${to}.js`
};

/** Typings written into a plugin's project: relative to each other, and the package's typings through its exports. */
export const PROJECT_STYLE: ImportStyle = {
  typesModule: "intellij-svelte/bridge",
  javaClassModule: "intellij-svelte/bridge",
  specifierOf({ from, to, isExternal }) {
    if (isExternal) {
      return `intellij-svelte/bridge/types/${to}.js`;
    }

    const relative = path.posix.relative(path.posix.dirname(from), to);
    return `${relative.startsWith(".") ? relative : `./${relative}`}.ts`;
  }
};
