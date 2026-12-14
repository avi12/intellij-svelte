import { statSync } from "node:fs";
import path from "node:path";

import { unmount } from "svelte";

import type { PluginFeatureContext } from "#src/app/feature.js";
import { mountOnTree } from "#src/dom/document.js";
import { errorText } from "#src/lib/errors.js";
import { TemplatesMessageType } from "#src/protocol/areas/project/templates.js";
import { alert } from "#src/web-apis/page/dialogs.js";

import FileTemplateDialog from "./FileTemplateDialog.svelte";
import { erased, generateFiles } from "./template-run.ts";
import type { TemplateEntry } from "./template-run.ts";

const SURFACE_PREFIX = "filetemplate:";

/** The folder an invocation points at: the folder chosen, or the one that holds the chosen file. */
function folderOf(chosen: string) {
  return statSync(chosen).isDirectory() ? chosen : path.dirname(chosen);
}

/**
 * Runs each new-file wizard when its entry of the New menu is chosen: a dialog with the template's step, then the
 * files `generate` returns, written by the IDE as one undoable command.
 *
 * @param templates - Each template's component and export, by the id of its action.
 * @returns The feature `runPlugin` attaches.
 */
export function fileTemplatesFeature(templates: Readonly<Record<string, TemplateEntry>>) {
  return ({ link, host, actions }: PluginFeatureContext) => {
    const closers = new Map<string, () => void>();

    function open({ actionId, directory }: { actionId: string; directory: string }) {
      const entry = templates[actionId];
      const isUnavailable = !entry || closers.has(actionId);
      if (isUnavailable) {
        return;
      }

      const { component, options, errorOf } = erased(entry);
      const fragment = host.renderer.createFragment();
      host.bindSurface({
        fragment,
        surface: `${SURFACE_PREFIX}${actionId}`
      });
      async function create(values: Record<string, unknown>) {
        close();
        try {
          const files = await generateFiles({
            options,
            values,
            directory
          });
          await link.sendMessage(TemplatesMessageType.WRITE_TEMPLATE_FILES, {
            directory,
            files
          });
        } catch (error) {
          await alert(`${options.title}: ${errorText(error)}`);
        }
      }

      const instance = mountOnTree({
        component: FileTemplateDialog,
        props: {
          title: options.title,
          component,
          initial: options.values,
          validate: errorOf,
          onok: create,
          oncancel: () => close()
        },
        renderer: host.renderer,
        target: fragment
      });
      function close() {
        closers.delete(actionId);
        // The dialog is still reporting its result: it goes once that is done
        queueMicrotask(() => {
          void unmount(instance);
          host.unbindSurface(fragment);
        });
      }

      closers.set(actionId, close);
    }

    for (const actionId of Object.keys(templates)) {
      actions.set(actionId, ({ path: chosen }) => {
        if (chosen !== null) {
          open({
            actionId,
            directory: folderOf(chosen)
          });
        }
      });
    }

    return () => {
      for (const close of closers.values()) {
        close();
      }

      for (const actionId of Object.keys(templates)) {
        actions.delete(actionId);
      }
    };
  };
}
