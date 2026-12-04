import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import type { BuildPlan } from "#src/pipeline/plan.js";

/** The module beside the development entry that imports every provider and accepts its own updates. */
export const PROVIDERS_FILE = "providers.js";

/** The id of the module the bundle starts from; it exists only inside the build. */
export const VIRTUAL_ENTRY = "virtual:intellij-svelte/entry";

interface Starter {
  readonly importLine: string;
  readonly functionName: string;
  readonly isHot: boolean;
}

const PRODUCTION_STARTER: Starter = {
  importLine: `import { runPlugin } from "${PACKAGE_NAME}";`,
  functionName: "runPlugin",
  isHot: false
};
const DEVELOPMENT_STARTER: Starter = {
  importLine: `import { providersInDevelopment, replaceActionInDevelopment, runPluginInDevelopment } from "${PACKAGE_NAME}/dev";`,
  functionName: "runPluginInDevelopment",
  isHot: true
};

function render({ plan, starter }: { plan: BuildPlan; starter: Starter }) {
  const contributions = plan
    .map(kind => kind.entryModule)
    .filter(contribution => !(starter.isHot && contribution.isProvidedByDevelopment));
  const imports = [
    starter.importLine,
    ...(starter.isHot ? [`import "./${PROVIDERS_FILE}";`] : []),
    `import { installWebApis } from "${PACKAGE_NAME}/web-apis";`,
    `import { loadStorage } from "${PACKAGE_NAME}/web-apis/storage";`,
    ...contributions.flatMap(contribution => contribution.imports ?? [])
  ];
  const features = [
    ...contributions.flatMap(contribution => contribution.features ?? []),
    ...(starter.isHot ? ["providersInDevelopment"] : [])
  ];
  const definition = [
    ...plan.flatMap(kind => kind.entryModule.definition ?? []),
    ...(features.length === 0 ? [] : [`features: [${features.join(", ")}]`])
  ];
  return [
    ...imports,
    "installWebApis();",
    ...(starter.isHot ? plan.flatMap(kind => kind.entryModule.hotUpdates ?? []) : []),
    `await ${starter.functionName}({ ${definition.join(", ")}, setup: loadStorage });`,
    ""
  ].join("\n");
}

/**
 * The source of the entry the bundle starts from: it imports what each
 * entrypoint kind lists for the plan (the entrypoints, and the features they
 * need), installs the web APIs and starts the plugin. A part the plugin does
 * not have is not imported, so it is not bundled.
 *
 * @param plan - What each kind adds to the plugin.
 * @returns JavaScript source.
 */
export function renderEntryModule(plan: BuildPlan) {
  return render({
    plan,
    starter: PRODUCTION_STARTER
  });
}

/**
 * The same entry for the development server: it starts the plugin over the
 * link the server keeps, so the entry can run again after an edit without
 * the IDE noticing.
 *
 * @param plan - What each kind adds to the plugin.
 * @returns JavaScript source.
 */
export function renderDevelopmentEntryModule(plan: BuildPlan) {
  return render({
    plan,
    starter: DEVELOPMENT_STARTER
  });
}

/**
 * The source of `providers.js`: it imports the providers of the language kinds by a glob, so a file added to or
 * removed from the entrypoints folder changes what it imports, and accepts its own updates, so neither that nor an
 * edit of a provider reaches the entry.
 *
 * @param options - The kinds' names, and the entrypoints folder as an import from the module's folder, ending in no slash.
 * @returns JavaScript source.
 */
export function renderProvidersModule({ kinds, entrypoints }: { kinds: readonly string[]; entrypoints: string }) {
  const names = kinds.join(",");
  const patterns = [`${entrypoints}/*.{${names}}.{ts,js}`, `${entrypoints}/*.{${names}}/index.{ts,js}`];
  return [
    `import { provideInDevelopment } from "${PACKAGE_NAME}/dev";`,
    `provideInDevelopment(import.meta.glob(${JSON.stringify(patterns)}, { eager: true }));`,
    "import.meta.hot?.accept();",
    ""
  ].join("\n");
}
