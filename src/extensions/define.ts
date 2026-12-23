import type { ExtensionDefinition, ExtensionImplementation, OptionsArgument, PointName } from "./types.ts";

/**
 * An extension of an IDE extension point, written in TypeScript, from the
 * module of `<name>.extension.ts`. The build generates a Kotlin class that
 * the IDE loads as the extension and that forwards each method to this
 * object. A method with no parameters may be a plain value instead of a
 * function (`getId: "my.widget"`): the build writes it into the class.
 *
 * The IDE may call an extension in a project that has no index. One whose
 * methods are of no use there says `needsIndex: true` in the options.
 *
 * Extensions are the most common way for a plugin to extend the IDE's functionality.
 *
 * @example
 * export default defineExtension("com.intellij.postStartupActivity", {
 *   execute: project => console.log(`opened ${project.name}`)
 * });
 *
 * @see https://plugins.jetbrains.com/docs/intellij/plugin-extensions.html
 */
export function defineExtension<Name extends PointName>(
  point: Name,
  implementation: ExtensionImplementation<Name>,
  ...[options]: OptionsArgument<Name>
) {
  const definition: ExtensionDefinition<Name> = {
    point,
    implementation,
    options
  };
  return definition;
}
