import { z } from "zod";

import { HostPlace } from "#src/manifest/files.js";
import { element } from "#src/pipeline/descriptor/xml.js";
import { hostClass, PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import { moduleSpecifier } from "#src/pipeline/kinds/definition.js";
import type { EntrypointKindDefinition } from "#src/pipeline/kinds/definition.js";
import { generatedClass, kotlinFile, kotlinString } from "#src/shims/kotlin.js";

/**
 * A built-in status bar widget a new widget is placed next to.
 *
 * @see https://plugins.jetbrains.com/docs/intellij/status-bar-widgets.html
 */
export const StatusBarAnchor = {
  /** The read-only lock of the file. */
  READ_ONLY: "readOnly",
  /** The caret's line and column. */
  POSITION: "position",
  /** The file's encoding. */
  ENCODING: "encoding",
  /** The file's line separator. */
  LINE_SEPARATOR: "lineSeparator"
} as const;

/** One of `StatusBarAnchor`'s values. */
export type StatusBarAnchor = (typeof StatusBarAnchor)[keyof typeof StatusBarAnchor];

/** Which side of the anchor the widget goes. */
export const StatusBarPosition = {
  /** Left of the anchor. */
  BEFORE: "before",
  /** Right of the anchor (the default). */
  AFTER: "after"
} as const;

/** One of `StatusBarPosition`'s values. */
export type StatusBarPosition = (typeof StatusBarPosition)[keyof typeof StatusBarPosition];

/** The ids the IDE gives the built-in widgets' factories: what `order` of `statusBarWidgetFactory` names. */
const ANCHOR_IDS: Readonly<Record<StatusBarAnchor, string>> = {
  [StatusBarAnchor.READ_ONLY]: "readOnlyWidget",
  [StatusBarAnchor.POSITION]: "positionWidget",
  [StatusBarAnchor.ENCODING]: "encodingWidget",
  [StatusBarAnchor.LINE_SEPARATOR]: "lineSeparatorWidget"
};

const EXPORT_NAME = "statusBar";
const FEATURE = "statusBarWidgetsFeature";
const FACTORY_NAME = "HostStatusBarWidgetFactory";
const FACTORY_BASE = hostClass(`statusbar.${FACTORY_NAME}`);
const MISSING_EXPORT = `a .statusbar.ts file exports its widget: export const ${EXPORT_NAME} = defineStatusBarWidget({ text: "..." })`;

const statusBarShape = {
  /** The name in the status bar's context menu, where the user hides the widget (the file's name when left out). */
  displayName: z.string().min(1).optional(),
  /** The built-in widget this one is placed next to. */
  anchor: z.enum(StatusBarAnchor).optional(),
  /** Which side of `anchor` it goes (`after` when left out). */
  position: z.enum(StatusBarPosition).optional(),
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
    'position says which side of an anchor the widget goes: add an `anchor` ("position", "encoding"...) or drop it',
  path: ["position"]
};

/** A `.statusbar.ts` file must export its widget. */
const requiredSchema = z
  .object(statusBarShape, { error: MISSING_EXPORT })
  .refine(({ anchor, position }) => anchor !== undefined || position === undefined, NEEDS_ANCHOR);

/** A `.statusbar.svelte` file may leave the widget out: its component alone is the widget. */
const optionalSchema = z
  .object(statusBarShape)
  .prefault({})
  .refine(({ anchor, position }) => anchor !== undefined || position === undefined, NEEDS_ANCHOR);

/** The options of a status bar widget as an entrypoint writes them; all optional. */
export type StatusBarWidgetOptions = z.input<typeof requiredSchema>;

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

function pascalCase(name: string) {
  const words = name.split(/[^A-Za-z0-9]+/u).filter(Boolean);
  const pascal = words.map(word => word.charAt(0).toUpperCase() + word.slice(1)).join("");
  return /^\d/u.test(pascal) ? `W${pascal}` : pascal;
}

function orderOf({
  anchor,
  position
}: {
  anchor: StatusBarAnchor | undefined;
  position: StatusBarPosition | undefined;
}) {
  return anchor === undefined ? undefined : `${position ?? StatusBarPosition.AFTER} ${ANCHOR_IDS[anchor]}`;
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
  const imports = planned.map(({ file }, i) =>
    isSurface
      ? `import ${prefix}${i}, * as ${prefix}Module${i} from ${moduleSpecifier(file)};`
      : `import { ${EXPORT_NAME} as ${prefix}${i} } from ${moduleSpecifier(file)};`
  );
  const entries = planned.map(({ id }, i) =>
    isSurface
      ? `{ id: ${JSON.stringify(id)}, widget: ${prefix}Module${i}.${EXPORT_NAME}, component: ${prefix}${i} }`
      : `{ id: ${JSON.stringify(id)}, widget: ${prefix}${i} }`
  );
  return {
    imports: [`import { ${FEATURE} } from "${PACKAGE_NAME}";`, ...imports],
    features: [`${FEATURE}([${entries.join(", ")}])`]
  };
}

/**
 * One kind of status bar widget: `<name>.statusbar.ts` (text, tooltip and icon, updated live from Node) or
 * `<name>.statusbar.svelte` (the same, plus a component shown in a popup when the user clicks it).
 */
function createStatusBarKind({ kind, indexFile, isSurface }: { kind: string; indexFile: string; isSurface: boolean }) {
  return {
    kind,
    pattern: /^(?<name>[\w-]+)\.statusbar$/u,
    indexFile,
    exportName: EXPORT_NAME,
    optionsSchema: isSurface ? optionalSchema : requiredSchema,
    async plan({ entrypoint: { name, file }, config, readOptions }) {
      const { displayName = name, anchor, position } = await readOptions();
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

/** `<name>.statusbar.ts`: a status bar widget whose text, tooltip and icon the plugin updates from Node. */
export const statusBarKind = createStatusBarKind({
  kind: "statusBar",
  indexFile: "index.ts",
  isSurface: false
});

/** `<name>.statusbar.svelte`: the same, and the component is shown in a popup when the user clicks the widget. */
export const statusBarSurfaceKind = createStatusBarKind({
  kind: "statusBarSurface",
  indexFile: "index.svelte",
  isSurface: true
});
