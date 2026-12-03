import path from "node:path";

import { HostPlace } from "#src/manifest/files.js";
import type { PlannedFile } from "#src/manifest/files.js";

import type { Catalogs } from "#src/i18n/catalog.js";
import type { I18nConfig } from "#src/i18n/config.js";
import { readCatalogs } from "./files.ts";
import { localizePluginXml } from "./localize.ts";
import { catalogProblems } from "./problems.ts";

/**
 * Reads the project's catalogs and checks them against the default locale; a disagreement stops the build, naming the
 * locale and the message. Also writes the lines that install them in the plugin's entry module.
 *
 * @param options - The project folder and the `i18n` config.
 * @returns The catalogs, and the module prelude that calls `i18n.configure` with them.
 */
export function readI18n({ root, config }: { root: string; config: I18nConfig }) {
  const { defaultLocale, dir } = config;
  const catalogs = readCatalogs({
    root,
    dir,
    defaultLocale
  });
  const problems = catalogProblems({
    catalogs,
    defaultLocale
  });
  if (problems.length > 0) {
    throw new Error(`the catalogs in ${path.join(root, dir)} disagree:\n  ${problems.join("\n  ")}`);
  }

  const imports = Object.keys(catalogs).map((locale, index) => ({
    locale,
    name: `catalog${index}`,
    file: path.resolve(root, dir, locale, "messages.json").replaceAll("\\", "/")
  }));
  const table = imports.map(({ locale, name }) => `${JSON.stringify(locale)}: ${name}`).join(", ");
  const configure = `i18n.configure({ defaultLocale: ${JSON.stringify(defaultLocale)}, catalogs });`;
  // A catalog edit is taken here, in place, so it does not run the whole plugin again. The files are written out: a
  // development server reads the accepted files from the call itself
  const accept = [
    `import.meta.hot?.accept([${imports.map(({ file }) => JSON.stringify(file)).join(", ")}], modules => {`,
    `  const locales = [${imports.map(({ locale }) => JSON.stringify(locale)).join(", ")}];`,
    "  for (const [index, module] of modules.entries()) {",
    "    const locale = locales[index];",
    "    if (module?.default && locale !== undefined) catalogs[locale] = module.default;",
    "  }",
    `  ${configure}`,
    "});"
  ];
  const prelude = [
    'import { i18n } from "intellij-svelte/i18n";',
    ...imports.map(({ name, file }) => `import ${name} from ${JSON.stringify(file)};`),
    `const catalogs = { ${table} };`,
    configure,
    ...accept
  ].join("\n");
  return {
    catalogs,
    prelude
  };
}

/**
 * Applies the catalogs to the descriptor: `__MSG_name__` resolved, the `resource-bundle` declared, one `.properties`
 * planned per locale.
 *
 * @param options - The rendered descriptor, the catalogs and the `i18n` config.
 * @returns The descriptor and the files to write into the host project.
 */
export function applyI18n({
  pluginXml,
  catalogs,
  config
}: {
  pluginXml: string;
  catalogs: Catalogs;
  config: I18nConfig;
}) {
  const localized = localizePluginXml({
    xml: pluginXml,
    catalogs,
    defaultLocale: config.defaultLocale,
    bundle: config.bundle
  });
  const files: PlannedFile[] = localized.files.map(({ to, text }) => ({
    to: `${HostPlace.RESOURCES}/${to}`,
    text
  }));
  return {
    pluginXml: localized.xml,
    files
  };
}

/**
 * Puts the lines that install the catalogs ahead of an entry module; ES imports hoist, so they run first.
 *
 * @param options - The prelude (none for a plugin without `i18n`) and the entry module source.
 * @returns The source.
 */
export function withPrelude({ prelude, source }: { prelude: string | undefined; source: string }) {
  return prelude === undefined ? source : `${prelude}\n${source}`;
}
