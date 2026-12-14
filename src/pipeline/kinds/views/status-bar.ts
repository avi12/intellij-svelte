import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { exportOf, moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { generatedClass, kotlinFile, kotlinString, pascalCase } from "#src/shims/kotlin.js";

/**
 * A built-in status bar widget a new widget is placed next to.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/status-bar-widgets.html
 */
export const StatusBarAlignment = {
  /** The read-only lock of the file. */
  READ_ONLY: "readOnly",
  /** The caret's line and column. */
  POSITION: "position",
  /** The file's encoding. */
  ENCODING: "encoding",
  /** The file's line separator. */
  LINE_SEPARATOR: "lineSeparator"
} as const;

/** One of `StatusBarAlignment`'s values. */
export type StatusBarAlignment = (typeof StatusBarAlignment)[keyof typeof StatusBarAlignment];

/** Which side of the anchor the widget goes. */
export const StatusBarPriority = {
  /** Left of the anchor. */
  BEFORE: "before",
  /** Right of the anchor (the default). */
  AFTER: "after"
} as const;

/** One of `StatusBarPriority`'s values. */
export type StatusBarPriority = (typeof StatusBarPriority)[keyof typeof StatusBarPriority];

/** The ids the IDE gives the built-in widgets' factories: what `order` of `statusBarWidgetFactory` names. */
const ANCHOR_IDS: Readonly<Record<StatusBarAlignment, string>> = {
  [StatusBarAlignment.READ_ONLY]: "readOnlyWidget",
  [StatusBarAlignment.POSITION]: "positionWidget",
  [StatusBarAlignment.ENCODING]: "encodingWidget",
  [StatusBarAlignment.LINE_SEPARATOR]: "lineSeparatorWidget"
};

const EXPORT_NAME = "statusBar";
const FEATURE = "statusBarWidgetsFeature";
const FACTORY_NAME = "HostStatusBarWidgetFactory";
const FACTORY_BASE = hostClass(`statusbar.${FACTORY_NAME}`);
const MISSING_EXPORT = 'a .status-bar.ts file exports its item: export default defineStatusBarItem({ text: "..." })';

const statusBarShape = {
  /** The name in the status bar's context menu, where the user hides the item (the file's name when left out). */
  title: z.string().min(1).optional(),
  /** The built-in widget this one is aligned with. */
  alignment: z.enum(StatusBarAlignment).optional(),
  /** Which side of `alignment` it goes (`after` when left out). */
  priority: z.enum(StatusBarPriority).optional(),
  /** The text it starts with; `update` changes it. */
  text: z.string().optional(),
  /** The tooltip it starts with. */
  tooltip: z.string().optional(),
  /** The icon it starts with: a field of the IDE's icons (`"AllIcons.General.Information"`) or an `.svg` or `.png` file. */
  icon: z.string().min(1).optional(),
  /** Runs when the user clicks it (a `.statusbar.ts` widget; a `.statusbar.svelte` widget opens its component instead). */
  onClick: z
    .custom<() => void | Promise<void>>(value => typeof value === "function", "onClick is a function")
    .optional()
};

const NEEDS_ANCHOR = {
  message:
    'priority says which side of the alignment widget the item goes: add an `alignment` ("position", "encoding"...) or drop it',
  path: ["priority"]
};

/** A `.status-bar.ts` file must export its item. */
const requiredSchema = z
  .object(statusBarShape, { error: MISSING_EXPORT })
  .refine(({ alignment, priority }) => alignment !== undefined || priority === undefined, NEEDS_ANCHOR);

/** A `.status-bar.svelte` file may leave the item out: its component alone is the item. */
const optionalSchema = z
  .object(statusBarShape)
  .prefault({})
  .refine(({ alignment, priority }) => alignment !== undefined || priority === undefined, NEEDS_ANCHOR);

/** The options of a status bar widget as an entrypoint writes them; all optional. */
export type StatusBarItemOptions = z.input<typeof requiredSchema>;

/** A status bar widget as plugin.xml declares it and the bundle runs it. */
interface PlannedStatusBar {
  readonly id: string;
  readonly order: string | undefined;
  readonly file: string;
  readonly className: string;
  readonly kotlin: {
    readonly path: string;
    readonly text: string;
  };
}

function orderOf({
  anchor,
  position
}: {
  anchor: StatusBarAlignment | undefined;
  position: StatusBarPriority | undefined;
}) {
  return anchor === undefined ? undefined : `${position ?? StatusBarPriority.AFTER} ${ANCHOR_IDS[anchor]}`;
}

function factoryClass({
  name,
  id,
  displayName,
  isSurface
}: {
  name: string;
  id: string;
  displayName: string;
  isSurface: boolean;
}) {
  const className = `${pascalCase(name)}${isSurface ? "Surface" : ""}StatusBarWidgetFactory`;
  const { path, text } = kotlinFile({
    name: className,
    imports: [FACTORY_BASE],
    declaration: [
      "/** A status bar widget of the plugin, generated from its `.statusbar` entrypoint; do not edit. */",
      `class ${className} :`,
      `  ${FACTORY_NAME}(`,
      `    widgetId = ${kotlinString(id)},`,
      `    displayName = ${kotlinString(displayName)},`,
      `    hasSurface = ${isSurface}`,
      "  )"
    ]
  });
  return {
    className,
    kotlin: {
      path,
      text
    }
  };
}

function bindingOf({ planned, isSurface }: { planned: readonly PlannedStatusBar[]; isSurface: boolean }) {
  const prefix = isSurface ? "surfaceStatusBar" : "textStatusBar";
  const imports = planned.map((one, i) =>
    isSurface
      ? `import ${prefix}${i}, * as ${prefix}Module${i} from ${moduleSpecifier(one.file)};`
      : `import { ${exportOf({
          planned: one,
          fallback: EXPORT_NAME
        })} as ${prefix}${i} } from ${moduleSpecifier(one.file)};`
  );
  const entries = planned.map((one, i) =>
    isSurface
      ? `{ id: ${JSON.stringify(one.id)}, widget: ${prefix}Module${i}.${exportOf({
          planned: one,
          fallback: EXPORT_NAME
        })}, component: ${prefix}${i} }`
      : `{ id: ${JSON.stringify(one.id)}, widget: ${prefix}${i} }`
  );
  return {
    imports: [`import { ${FEATURE} } from "${PACKAGE_NAME}";`, ...imports],
    features: [`${FEATURE}([${entries.join(", ")}])`]
  };
}

/**
 * One kind of status bar widget: `<name>.status-bar.ts` (text, tooltip and icon, updated live from Node) or
 * `<name>.status-bar.svelte` (the same, plus a component shown in a popup when the user clicks it).
 */
function createStatusBarKind({ kind, indexFile, isSurface }: { kind: string; indexFile: string; isSurface: boolean }) {
  return {
    kind,
    pattern: /^(?<name>[\w-]+)\.status-bar$/u,
    indexFile,
    exportName: EXPORT_NAME,
    optionsSchema: isSurface ? optionalSchema : requiredSchema,
    async plan({ entrypoint: { name, file }, config, readOptions }) {
      const { title: displayName = name, alignment: anchor, priority: position } = await readOptions();
      const id = `${config.manifest.id}.${name}`;
      return {
        id,
        order: orderOf({
          anchor,
          position
        }),
        file,
        ...factoryClass({
          name,
          id,
          displayName,
          isSurface
        })
      } satisfies PlannedStatusBar;
    },
    pluginXml: planned => ({
      extensions: planned.flatMap(({ id, order, className }) =>
        element({
          name: "statusBarWidgetFactory",
          attributes: {
            id,
            implementation: generatedClass(className),
            order
          }
        })
      )
    }),
    entryModule: planned =>
      planned.length === 0
        ? {}
        : bindingOf({
            planned,
            isSurface
          }),
    hostFiles: planned =>
      Object.fromEntries(
        planned.map(({ kotlin }) => [`${HostPlace.KOTLIN}/${kotlin.path}`, { content: kotlin.text }] as const)
      )
  } satisfies EntrypointKindDefinition<typeof requiredSchema | typeof optionalSchema, PlannedStatusBar>;
}

/** `<name>.status-bar.ts`: a status bar widget whose text, tooltip and icon the plugin updates from Node. */
export const statusBarKind = createStatusBarKind({
  kind: "statusBar",
  indexFile: "index.ts",
  isSurface: false
});

/** `<name>.status-bar.svelte`: the same, and the component is shown in a popup when the user clicks the widget. */
export const statusBarSurfaceKind = createStatusBarKind({
  kind: "statusBarSurface",
  indexFile: "index.svelte",
  isSurface: true
});
