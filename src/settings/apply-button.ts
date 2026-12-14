import { onDestroy } from "svelte";

import { ideLink } from "#src/ide/connection.js";
import { SettingsMessageType } from "#src/protocol/areas/ui/settings.js";

/** What the Apply button runs, in the order the pages asked; only the page the Settings dialog shows has any. */
const applyHandlers = new Set<() => unknown>();

/**
 * Runs what the shown settings page registered with `useApplyButton`; the host calls it when the user presses Apply
 * or OK.
 *
 * @returns Resolves when every handler has finished.
 */
export async function runApplyHandlers() {
  await Promise.all([...applyHandlers].map(async handler => handler()));
}

/**
 * Gives a settings page an Apply button: call it while the component is set up, for a page whose options say
 * `hasApplyButton: true`. Changes wait for Apply instead of saving as they are made. The handler is removed when the
 * component is destroyed, and the button shows as clean again.
 *
 * @example
 * const { setModified } = useApplyButton({ onApply: () => settings.set(draft) });
 * $effect(() => setModified(draft !== settings.get()));
 *
 * @param options - `onApply`, run when the user presses Apply or OK.
 * @returns The control of the button.
 */
export function useApplyButton({ onApply }: { onApply: () => unknown }) {
  applyHandlers.add(onApply);
  onDestroy(() => {
    applyHandlers.delete(onApply);
    ideLink().notify(SettingsMessageType.SETTINGS_MODIFIED, { isModified: false });
  });
  return {
    /** Says whether the page holds changes that are not saved yet; the Apply button is enabled while it is true. */
    setModified(isModified: boolean) {
      ideLink().notify(SettingsMessageType.SETTINGS_MODIFIED, { isModified });
    }
  };
}
