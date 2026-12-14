// A list to choose from, filtered as the user types: VS Code's quick pick, as vscode-svelte's `pickValues` shapes it.

import { ideLink } from "#src/ide/connection.js";
import { DialogsMessageType } from "#src/protocol/areas/ui/dialogs.js";

/** What the quick pick shows for a value, and how that value comes back. */
export interface PickItem<Value> {
  readonly value: Value;
  /** What the filter matches. */
  readonly label: string;
  /** Grey text beside the label. */
  readonly description?: string;
  /** Grey text under the label. */
  readonly detail?: string;
  /** Selected when a pick of many opens. */
  readonly isPicked?: boolean;
}

/** What `pickValues` shows. */
export interface PickOptions<Value> {
  readonly items: readonly PickItem<Value>[];
  readonly title?: string;
  /** The grey hint under the list. */
  readonly placeholder?: string;
  /** Checkboxes: several items may be chosen. */
  readonly canPickMany?: boolean;
  /** The filter also matches each item's description. */
  readonly canMatchDescription?: boolean;
  /** The filter also matches each item's detail. */
  readonly canMatchDetail?: boolean;
}

/**
 * Shows a quick pick; resolves with the values of the items chosen, `undefined` when it was dismissed.
 *
 * @example
 *   const tags = await pickValues({ items: [{ value: 1, label: "bug" }, { value: 2, label: "docs" }], canPickMany: true });
 *   if (tags) await label(tags);
 *
 * @param options - The items and how the pick looks and filters.
 * @returns The chosen values, in the items' order.
 */
export async function pickValues<Value>({
  items,
  title,
  placeholder,
  canPickMany = false,
  canMatchDescription = false,
  canMatchDetail = false
}: PickOptions<Value>) {
  const chosen = await ideLink().sendMessage(DialogsMessageType.SHOW_QUICK_PICK, {
    title,
    placeholder,
    items: items.map(({ label, description, detail, isPicked = false }) => ({
      label,
      description,
      detail,
      isPicked
    })),
    canPickMany,
    canMatchDescription,
    canMatchDetail
  });
  return chosen?.flatMap(index => {
    const item = items[index];
    return item ? [item.value] : [];
  });
}

/**
 * Shows a quick pick of one item; resolves with its value, `undefined` when it was dismissed.
 *
 * @example
 *   const branch = await pickValue({ items: branches.map(name => ({ value: name, label: name })), title: "Checkout" });
 *   if (branch !== undefined) await checkout(branch);
 *
 * @param options - As `pickValues`, without `canPickMany`.
 * @returns The chosen value.
 */
export async function pickValue<Value>(options: Omit<PickOptions<Value>, "canPickMany">) {
  const [value] = (await pickValues(options)) ?? [];
  return value;
}
