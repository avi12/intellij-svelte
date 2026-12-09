import { z } from "zod";

const namesSchema = z.union([z.string().min(1), z.array(z.string().min(1)).min(1).readonly()]);

/**
 * When the plugin is active in a project; the host checks it and keeps the answer, so a file of another project
 * never reaches Node. Every part given must hold, and a part with several names holds when any of them does.
 */
export const projectGateSchema = z
  .object({
    /** Package names in a `package.json` of the project (dependencies, dev, peer or optional): `"winui-svelte"`. */
    dependsOn: namesSchema.optional(),
    /** Paths relative to the project: `"svelte.config.js"`. */
    fileExists: namesSchema.optional(),
    /** The user trusts the project: nothing of the plugin starts in one open in the IDE's safe mode. */
    isTrusted: z.literal(true).optional()
  })
  .refine(
    ({ dependsOn, fileExists, isTrusted }) => (dependsOn ?? fileExists ?? isTrusted) !== undefined,
    'activeWhen needs dependsOn, fileExists or isTrusted, for example { dependsOn: "winui-svelte" }'
  );

/**
 * The JSON the host reads the gate from.
 *
 * @param gate - The checked gate.
 * @returns The names of each part as a list, an absent part being an empty one, and whether trust is required.
 */
export function renderProjectGate({ dependsOn = [], fileExists = [], isTrusted }: z.infer<typeof projectGateSchema>) {
  return JSON.stringify({
    dependsOn: [dependsOn].flat(),
    fileExists: [fileExists].flat(),
    isTrusted
  });
}
