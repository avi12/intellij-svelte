import type { Manifest } from "#src/entrypoints/options.js";
import {
  DEV_SURFACE_OPENER_CLASS,
  JCEF_MODULE,
  OPTIONAL_DESCRIPTOR,
  PLATFORM_MODULE,
  stickyNotificationGroupId,
  TEST_RUNNER_MODULE
} from "#src/pipeline/host/host-contract.js";
import type { BuildPlan } from "#src/pipeline/plan.js";

import { element } from "./xml.ts";

/** Modules an IDE may not have, which the plugin loads without. */
const OPTIONAL_MODULES: ReadonlySet<string> = new Set([JCEF_MODULE, TEST_RUNNER_MODULE]);

/**
 * The plugin descriptor for a build plan: the identity from the manifest, and
 * the lines each entrypoint kind adds, each pointing at the one generic host
 * class for its kind; a part the plugin does not have is not declared.
 *
 * @param options - The manifest (with its version resolved) and the plan.
 * @returns The text of `META-INF/plugin.xml`.
 */
export function renderPluginXml({
  manifest,
  version,
  plan,
  required = [],
  declared
}: {
  manifest: Manifest;
  version: string;
  plan: BuildPlan;
  /** The IDE plugins and modules the library's own components need (see `requires`), declared once each. */
  required?: readonly string[];
  /** What the config's `declarative` and `languages` add: attributes of the root and more children of it. */
  declared?: {
    rootAttributes: Readonly<Record<string, string | undefined>>;
    lines: readonly string[];
  };
}) {
  const { id, name, vendor, description, sinceBuild } = manifest;
  const extensions = [
    ...element({
      name: "notificationGroup",
      attributes: {
        id,
        displayType: "BALLOON"
      }
    }),
    ...element({
      name: "notificationGroup",
      attributes: {
        id: stickyNotificationGroupId(id),
        displayType: "STICKY_BALLOON"
      }
    }),
    ...plan.flatMap(kind => kind.pluginXml.extensions ?? []),
    ...element({
      name: "postStartupActivity",
      attributes: {
        implementation: DEV_SURFACE_OPENER_CLASS
      }
    })
  ];
  const actions = plan.flatMap(kind => kind.pluginXml.actions ?? []);
  const lines = element({
    name: "idea-plugin",
    attributes: declared?.rootAttributes ?? {},
    body: [
      ...element({
        name: "id",
        attributes: {},
        body: id
      }),
      ...element({
        name: "name",
        attributes: {},
        body: name
      }),
      ...element({
        name: "version",
        attributes: {},
        body: version
      }),
      ...element({
        name: "vendor",
        attributes: {
          url: vendor.url,
          email: vendor.email
        },
        body: vendor.name
      }),
      ...element({
        name: "description",
        attributes: {},
        body: description
      }),
      ...element({
        name: "idea-version",
        attributes: {
          "since-build": sinceBuild
        }
      }),
      ...element({
        name: "depends",
        attributes: {},
        body: PLATFORM_MODULE
      }),
      ...[...new Set([...required, ...plan.flatMap(kind => kind.pluginXml.dependencies ?? [])])].flatMap(dependency =>
        element({
          name: "depends",
          attributes: OPTIONAL_MODULES.has(dependency)
            ? {
                optional: "true",
                "config-file": OPTIONAL_DESCRIPTOR
              }
            : {},
          body: dependency
        })
      ),
      ...(declared?.lines ?? []),
      ...element({
        name: "extensions",
        attributes: {
          defaultExtensionNs: "com.intellij"
        },
        body: extensions
      }),
      ...(actions.length === 0
        ? []
        : element({
            name: "actions",
            attributes: {},
            body: actions
          }))
    ]
  });
  return `${lines.join("\n")}\n`;
}
