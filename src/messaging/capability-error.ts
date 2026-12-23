import type { Capability } from "#src/protocol/names/capability.js";

const NAME = "CapabilityUnavailableError";

/**
 * What a call rejects with when the project lacks a capability it takes: the index is still being built or never will
 * be, or this IDE has no browser or no terminal. The call did not run, so it says nothing about what there is to find.
 * Do the work another way, or call again when `onCapabilityChanged` says the project has it.
 *
 * @example
 * const headings = await allIndexKeys("headings").catch(error => {
 *   if (!(error instanceof CapabilityUnavailableError)) throw error; // `headings` is undefined: there is no index
 * });
 */
export class CapabilityUnavailableError extends Error {
  override readonly name: string = NAME;
  /** What the project does not have: `"index"`, `"browser"` or `"terminal"`. */
  readonly capability: Capability;

  /**
   * An error that names the capability. A test of a plugin throws one from a fake IDE's answer to play a project
   * without it.
   *
   * @param options - What is missing, and a message in place of the default one.
   */
  constructor({
    capability,
    message = `the project has no ${capability} now`
  }: {
    capability: Capability;
    message?: string;
  }) {
    super(message);
    this.capability = capability;
  }

  /**
   * Goes by the name, not the class: a development run holds several copies of this module, and the one that raised the
   * error need not be the one the plugin imported.
   */
  static override [Symbol.hasInstance](value: unknown): value is CapabilityUnavailableError {
    return value instanceof Error && value.name === NAME;
  }
}
