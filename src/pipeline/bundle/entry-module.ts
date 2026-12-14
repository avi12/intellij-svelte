import { oldSuffixesOf } from "#src/migrations/table.js";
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

/** The names an `import` statement binds. */
function bindingsOf(statement: string) {
  const clause = /^import\s+(?<clause>[^"']+?)\s+from\s/u.exec(statement)?.groups?.["clause"] ?? "";
  return clause
    .replaceAll(/[{}]/gu, ",")
    .split(",")
    .flatMap(
      part =>
        part
          .trim()
          .split(/\s+as\s+/u)
          .at(-1) || []
    );
}

/**
 * A feature of the development entry with what it is made from, so a run of the entry that follows an edit replaces
 * only the features the edit changed.
 */
function liveFeature({ source, inputs }: { source: string; inputs: readonly string[] }) {
  return `{ key: ${JSON.stringify(source)}, inputs: [${inputs.join(", ")}], feature: ${source} }`;
}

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
  const features = starter.isHot
    ? [
        ...contributions.flatMap(contribution => {
          const inputs = (contribution.imports ?? []).flatMap(statement => bindingsOf(statement));
          return (contribution.features ?? []).map(source =>
            liveFeature({
              source,
              inputs
            })
          );
        }),
        liveFeature({
          source: "providersInDevelopment",
          inputs: ["providersInDevelopment"]
        })
      ]
    : contributions.flatMap(contribution => contribution.features ?? []);
  const featuresMember = starter.isHot ? "liveFeatures" : "features";
  const definition = [
    ...plan.flatMap(kind => kind.entryModule.definition ?? []),
    ...(features.length === 0 ? [] : [`${featuresMember}: [${features.join(", ")}]`])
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
  // Files of a kind's old suffix are swapped too, for one minor version
  const names = kinds.flatMap(kind => [kind, ...oldSuffixesOf(kind)]).join(",");
  const patterns = [`${entrypoints}/*.{${names}}.{ts,js}`, `${entrypoints}/*.{${names}}/index.{ts,js}`];
  return [
    `import { provideInDevelopment } from "${PACKAGE_NAME}/dev";`,
    `provideInDevelopment(import.meta.glob(${JSON.stringify(patterns)}, { eager: true }));`,
    "import.meta.hot?.accept();",
    ""
  ].join("\n");
}
