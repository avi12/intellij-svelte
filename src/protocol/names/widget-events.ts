import { z } from "zod";

/** What a text input reports when its text changes or Enter is pressed. */
export const valueEventSchema = z.object({ value: z.string() });

/** What a number field reports when its value changes. */
export const numberEventSchema = z.object({ value: z.number() });

/** What a check box reports when it is toggled. */
export const selectedEventSchema = z.object({ isSelected: z.boolean() });

/** What a list, a combo box or a tab strip reports; -1 when nothing is selected. */
export const selectedIndexEventSchema = z.object({ selectedIndex: z.int().min(-1) });

/** The payload of `oninput` and `onsubmit`: the whole text, not the change. */
export type ValueEvent = z.infer<typeof valueEventSchema>;
/** The payload of a number field's `oninput`: the number after the change. */
export type NumberEvent = z.infer<typeof numberEventSchema>;
/** The payload of a check box's `onchange`: the state after the toggle. */
export type SelectedEvent = z.infer<typeof selectedEventSchema>;
/** The payload of a selection event: the index of the item, or -1 for none. */
export type SelectedIndexEvent = z.infer<typeof selectedIndexEventSchema>;
