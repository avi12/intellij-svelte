import { PACKAGE_NAME } from "#src/pipeline/host/host-contract.js";
import type { BuildPlan } from "#src/pipeline/plan.js";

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
  importLine: `import { replaceActionInDevelopment, runPluginInDevelopment } from "${PACKAGE_NAME}/dev";`,
  functionName: "runPluginInDevelopment",
  isHot: true
};

function render({ plan, starter }: { plan: BuildPlan; starter: Starter }) {
  const imports = [
    starter.importLine,
    `import { installWebApis } from "${PACKAGE_NAME}/web-apis";`,
    `import { loadStorage } from "${PACKAGE_NAME}/web-apis/storage";`,
    ...plan.flatMap(kind => kind.entryModule.imports ?? [])
  ];
  const features = plan.flatMap(kind => kind.entryModule.features ?? []);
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
