import type { PluginFeatureContext } from "#src/app/feature.js";
import { TemplatesMessageType } from "#src/protocol/areas/project/templates.js";

import { erased, generateFiles } from "./template-run.ts";
import type { TemplateEntry } from "./template-run.ts";
import TemplateForm from "./TemplateForm.svelte";

const SURFACE_PREFIX = "projecttemplate:";

/**
 * Makes each project template's step a surface of the New Project wizard, reports whether its values are valid and
 * answers with the files once the new project exists.
 *
 * @param templates - Each template's component and export, by entrypoint name.
 * @returns The feature `runPlugin` attaches.
 */
export function projectTemplatesFeature(templates: Readonly<Record<string, TemplateEntry>>) {
  return ({ link, connected, surfaces }: PluginFeatureContext) => {
    const chosen = new Map<string, Record<string, unknown>>();
    for (const [name, entry] of Object.entries(templates)) {
      const { component, options, errorOf } = erased(entry);
      chosen.set(name, options.values);
      surfaces.set(`${SURFACE_PREFIX}${name}`, internals =>
        TemplateForm(internals, {
          component,
          initial: options.values,
          onchange(values: Record<string, unknown>) {
            chosen.set(name, values);
            link.notify(TemplatesMessageType.TEMPLATE_STATE, {
              template: name,
              error: errorOf(values)
            });
          }
        })
      );
    }

    return link.onMessage(TemplatesMessageType.GENERATE_TEMPLATE, async ({ data: { template, directory } }) => {
      await connected;
      const entry = templates[template];
      const values = chosen.get(template);
      if (!entry || !values) {
        throw new Error(`no project template is named "${template}": build the plugin again`);
      }

      const { options } = erased(entry);
      return {
        files: await generateFiles({
          options,
          values,
          directory
        })
      };
    });
  };
}
