import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";

import typescript from "typescript";

import { guideFiles } from "#scripts/api-doc/guides.ts";

// Quick Documentation (Ctrl+Q) is what a plugin author reads: every public function and prop carries a JSDoc, and
// every concept the IntelliJ Platform names links to its page of the Plugin SDK docs.

const DEFINE_FILES = [
  "src/entrypoints/define/define.ts",
  "src/entrypoints/define/define-language.ts",
  "src/entrypoints/cosmetics.ts",
  "src/extensions/define.ts",
  "src/entrypoints/navigation.ts"
] as const;
const PUBLIC_FUNCTION_FILES = [...DEFINE_FILES, "src/ide/index.ts", "src/settings/settings-store.ts"] as const;
const OPTION_SCHEMA_FILES = [
  "src/entrypoints/options.ts",
  "src/pipeline/kinds/actions/action.ts",
  "src/pipeline/kinds/actions/action-groups.ts",
  "src/pipeline/kinds/actions/shortcuts.ts",
  "src/pipeline/kinds/language/insight/diagnostics.ts",
  "src/pipeline/kinds/views/editor.ts",
  "src/pipeline/kinds/views/settings.ts",
  "src/pipeline/kinds/views/tool-window.ts"
] as const;
const OPTION_SCHEMA_NAME = /(?:OptionsSchema|^manifestSchema|^configSchema|^actionGroupSchema|^enabledWhenSchema)$/u;
const PROPS_FOLDER = "src/components/widget/props";
const SDK_DOCS = "https://plugins.jetbrains.com/docs/intellij/";
const SDK_MAPPED = [
  ["src/pipeline/kinds/views/tool-window.ts", "ToolWindowAnchor"],
  ["src/pipeline/kinds/actions/action-groups.ts", "ActionGroup"],
  ["src/pipeline/kinds/actions/action-groups.ts", "GroupAnchor"],
  ["src/pipeline/kinds/actions/shortcuts.ts", "Keymap"],
  ["src/pipeline/kinds/views/settings.ts", "SettingsParent"],
  ["src/pipeline/kinds/views/editor.ts", "EditorPlacement"],
  ["src/protocol/areas/ui/notifications.ts", "NotificationType"],
  ["src/protocol/areas/language/insight/diagnostics.ts", "DiagnosticSeverity"],
  ["src/protocol/areas/ui/dialogs.ts", "MessageIcon"],
  ["src/protocol/areas/ui/actions.ts", "ActionPlace"],
  ["src/protocol/areas/editor/markers/decorations.ts", "LineStatus"],
  ["src/protocol/areas/ui/progress.ts", "ProgressLocation"],
  ["src/pipeline/kinds/views/status-bar.ts", "StatusBarAnchor"],
  ["src/theme/types.ts", "ThemeParent"],
  ["src/theme/types.ts", "FontStyle"],
  ["src/manifest/point-schema.ts", "ExtensionOs"],
  ["src/manifest/declarative.ts", "ExtensionPointArea"],
  ["src/protocol/areas/editor/markers/banner.ts", "BannerStatus"],
  ["src/protocol/areas/editor/markers/gutter.ts", "GutterAlignment"]
] as const;

function sourceOf(file: string) {
  return typescript.createSourceFile(file, readFileSync(file, "utf8"), typescript.ScriptTarget.ESNext, true);
}

function hasDoc(node: typescript.Node) {
  return typescript.getJSDocCommentsAndTags(node).length > 0;
}

test("every exported function of the public entry points has a JSDoc", () => {
  const missing = PUBLIC_FUNCTION_FILES.flatMap(file =>
    sourceOf(file).statements.flatMap(statement => {
      const isUndocumentedFunction = typescript.isFunctionDeclaration(statement) && !hasDoc(statement);
      const isExported =
        typescript.isFunctionDeclaration(statement) &&
        typescript.getCombinedModifierFlags(statement) & typescript.ModifierFlags.Export;
      return isUndocumentedFunction && isExported ? [`${file}: ${statement.name?.text}`] : [];
    })
  );
  assert.deepEqual(missing, []);
});

test("every prop of a component has a JSDoc", () => {
  const missing = readdirSync(PROPS_FOLDER)
    .flatMap(file => [...sourceOf(`${PROPS_FOLDER}/${file}`).statements])
    .flatMap(statement =>
      typescript.isInterfaceDeclaration(statement)
        ? statement.members
            .filter(member => !hasDoc(member))
            .map(member => `${statement.name.text}.${member.name?.getText() ?? "?"}`)
        : []
    );
  assert.deepEqual(missing, []);
});

test("every closed set the IntelliJ Platform names links to its Plugin SDK page", () => {
  const missing = SDK_MAPPED.filter(([file, name]) => {
    const source = readFileSync(file, "utf8");
    const declaration = new RegExp(String.raw`(?<doc>/\*\*(?:(?!\*/)[\s\S])*\*/)\s*export const ${name} =`, "u");
    return !(declaration.exec(source)?.groups?.["doc"] ?? "").includes(`@see ${SDK_DOCS}`);
  });
  assert.deepEqual(missing, []);
});

test("web-types.json is what the prop types give", () => {
  const { status, stderr } = spawnSync("node", ["scripts/web-types/gen-web-types.ts", "--check"], {
    encoding: "utf8"
  });
  assert.equal(status, 0, stderr);
});

function sdkLinksIn(file: string) {
  return [...readFileSync(file, "utf8").matchAll(/export function (?<name>define\w+)/gu)].map(
    match => match.groups?.["name"] ?? ""
  );
}

test("every define function is documented with a link to its Plugin SDK page", () => {
  const missing = DEFINE_FILES.flatMap(file =>
    sdkLinksIn(file).filter(name => {
      const source = readFileSync(file, "utf8");
      const doc = new RegExp(String.raw`(?<doc>/\*\*(?:(?!\*/)[\s\S])*\*/)\s*export function ${name}`, "u");
      return !(doc.exec(source)?.groups?.["doc"] ?? "").includes(`@see ${SDK_DOCS}`);
    })
  );
  assert.deepEqual(missing, []);
});

test("every public option of an entrypoint, the config and a notification has a JSDoc", () => {
  const missing = OPTION_SCHEMA_FILES.flatMap(file =>
    sourceOf(file).statements.flatMap(statement =>
      typescript.isVariableStatement(statement)
        ? statement.declarationList.declarations.flatMap(declaration => {
            const call = declaration.initializer;
            const isOptionSchema = OPTION_SCHEMA_NAME.test(declaration.name.getText());
            const object = call !== undefined && typescript.isCallExpression(call) ? call.arguments[0] : undefined;
            return isOptionSchema && object !== undefined && typescript.isObjectLiteralExpression(object)
              ? object.properties
                  .filter(property => !hasDoc(property))
                  .map(property => `${file}: ${declaration.name.getText()}.${property.name?.getText()}`)
              : [];
          })
        : []
    )
  );
  const notificationMissing = sourceOf("src/web-apis/notifications/notification.ts").statements.flatMap(statement =>
    typescript.isInterfaceDeclaration(statement)
      ? statement.members
          .filter(member => !hasDoc(member))
          .map(member => `${statement.name.text}.${member.name?.getText()}`)
      : []
  );
  assert.deepEqual([...missing, ...notificationMissing], []);
});

test("the guides name every define function", () => {
  const readme = ["README.md", ...guideFiles()].map(file => readFileSync(file, "utf8")).join("\n");
  const missing = DEFINE_FILES.flatMap(file => sdkLinksIn(file)).filter(name => !readme.includes(`${name}(`));
  assert.deepEqual(missing, []);
});
