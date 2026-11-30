import type { ExtensionDefinition, ExtensionImplementation, OptionsArgument, PointName } from "./types.ts";

/**
 * An extension of an IDE extension point, written in TypeScript, from the
 * module of `<name>.extension.ts`. The build generates a Kotlin class that
 * the IDE loads as the extension and that forwards each method to this
 * object. A method with no parameters may be a plain value instead of a
 * function (`getId: "my.widget"`): the build writes it into the class.
 *
 * @example
 * export const extension = defineExtension("com.intellij.postStartupActivity", {
 *   execute: project => console.log(`opened ${project.name}`)
 * });
 *
 * Extensions are the most common way for a plugin to extend the IDE's functionality.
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
