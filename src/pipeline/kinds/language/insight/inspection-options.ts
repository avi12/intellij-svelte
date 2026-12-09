import { z } from "zod";

import { sentenceOf } from "#src/lib/title.js";

const optionValueSchema = z.union([z.boolean(), z.number(), z.string()]);

/** The value of one setting of an inspection. */
export type InspectionValue = z.infer<typeof optionValueSchema>;

const detailedSchema = z.strictObject({
  /** The value until the user changes it; its type chooses the control (checkbox, number or text field). */
  value: optionValueSchema,
  /** What the settings say beside the control; by default the name in words. */
  label: z.string().min(1).optional(),
  /** Makes a text setting a drop-down of these. */
  choices: z.array(z.string().min(1)).min(1).optional()
});

/** The settings of an inspection: by name, the default value, or the value with its label and choices. */
export const inspectionOptionsSchema = z.record(
  z.string().regex(/^[A-Za-z]\w*$/u, "an option's name is a JavaScript identifier, like maxLength"),
  z.union([optionValueSchema, detailedSchema])
);

/** The settings of an inspection as an entrypoint declares them. */
export type InspectionOptions = Readonly<Record<string, z.input<typeof optionValueSchema> | Detailed>>;

interface Detailed {
  readonly value: InspectionValue;
  readonly label?: string;
  readonly choices?: readonly string[];
}

type Widened<Value> = Value extends boolean
  ? boolean
  : Value extends number
    ? number
    : Value extends string
      ? string
      : never;

/** What `run` reads from `document.options` for these declared settings. */
export type InspectionValues<Options> = {
  readonly [Name in keyof Options]: Options[Name] extends { readonly choices: readonly (infer Choice)[] }
    ? Choice
    : Options[Name] extends { readonly value: infer Value }
      ? Widened<Value>
      : Widened<Options[Name]>;
};

/**
 * Spells every setting out in full, in the order declared.
 *
 * @example
 *   describeOptions({ maxLength: 80 }); // [{ key: "maxLength", label: "Max length", value: 80 }]
 * @param options - The declared settings.
 * @returns One entry per setting.
 */
export function describeOptions(options: z.infer<typeof inspectionOptionsSchema> = {}) {
  return Object.entries(options).map(([key, declared]) => {
    const {
      value,
      label = sentenceOf(key.replace(/(?<=[a-z\d])(?=[A-Z])/gu, "-").toLowerCase()),
      choices
    } = typeof declared === "object" ? declared : { value: declared };
    return {
      key,
      label,
      value,
      choices
    };
  });
}
