import type { ActionGroup } from "#src/pipeline/kinds/actions/action-groups.js";

/**
 * What a plugin tells the types about itself, so its entrypoints are checked against its own config. Add the
 * config to it once, in `intellij-svelte.config.ts`:
 *
 * ```ts
 * declare module "intellij-svelte/entrypoints" {
 *   interface Register { config: typeof config }
 * }
 * ```
 *
 * From then on an action's `group` accepts only a built-in group, one of `actionGroups` or one of
 * `externalActionGroups`. Without it, any string is accepted and the build is what checks.
 */
export interface Register {}

type RegisteredConfig = Register extends { config: infer Options } ? Options : never;

type IdsOf<Groups> = Groups extends readonly (infer Group)[]
  ? Group extends { id: infer GroupId extends string }
    ? GroupId
    : Group extends string
      ? Group
      : never
  : never;

type OwnGroupId = RegisteredConfig extends { actionGroups: infer Groups } ? IdsOf<Groups> : never;
type ExternalGroupId = RegisteredConfig extends { externalActionGroups: infer Groups } ? IdsOf<Groups> : never;

/** A group an action can be put in: any string until the plugin registers its config, then only the groups that exist. */
export type ActionGroupId = [RegisteredConfig] extends [never]
  ? ActionGroup | (string & Record<never, never>)
  : ActionGroup | OwnGroupId | ExternalGroupId;
